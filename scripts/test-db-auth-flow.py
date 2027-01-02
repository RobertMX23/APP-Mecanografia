#!/usr/bin/env python3
r"""
Suite automatizada de pruebas de integración de flujo:
Firebase Auth Emulator + services/api-go + PostgreSQL 16 (5 escenarios).

Valida:
  1. Auth Guard (401 sin token / token inválido -> 0 filas en SQL)
  2. Merge Guest ACID (UPSERT users -> keyboard_profiles -> typing_sessions)
  3. Idempotencia (reintento de merge-guest y POST /v1/sessions -> 0 duplicados)
  4. Aislamiento Multi-Usuario (Usuario B no ve sesiones de Usuario A)
  5. Hidratación de recent_sessions[] y persistencia real en PostgreSQL tras reinicio de api-go

Uso:
  .\.venv\Scripts\python.exe scripts/test-db-auth-flow.py
"""

from __future__ import annotations

import base64
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

AUTH_URL = "http://localhost:9099"
API_URL = "http://localhost:8081"
PUBSUB_URL = "http://localhost:8085"


def http_json(
    method: str,
    url: str,
    payload: dict | None = None,
    token: str | None = None,
) -> tuple[int, dict]:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        try:
            body = json.loads(raw)
        except Exception:
            body = {"raw": raw}
        return exc.code, body


def psql_scalar(query: str) -> str:
    proc = subprocess.run(
        [
            "docker",
            "exec",
            "app-mecanografia-postgres",
            "psql",
            "-U",
            "app_user",
            "-d",
            "app_mecanografia",
            "-t",
            "-A",
            "-c",
            query,
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    return proc.stdout.strip()


def signup_test_user(email: str, display_name: str) -> tuple[str, str]:
    st, data = http_json(
        "POST",
        f"{AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key",
        {"email": email, "password": "Password123!", "returnSecureToken": True},
    )
    assert st == 200, f"signUp failed ({st}): {data}"
    token = data["idToken"]
    uid = data["localId"]
    http_json(
        "POST",
        f"{AUTH_URL}/identitytoolkit.googleapis.com/v1/accounts:update?key=fake-api-key",
        {"idToken": token, "displayName": display_name, "returnSecureToken": False},
    )
    return uid, token


def cleanup_test_rows() -> None:
    # Orden estricto de FKs en 001_init.sql: organization_members -> organizations -> skill_badges -> typing_sessions -> users
    psql_scalar(
        "DELETE FROM organization_members WHERE user_id IN "
        "(SELECT user_id FROM users WHERE email LIKE 'test-flow-%@test.local');"
    )
    psql_scalar(
        "DELETE FROM organizations WHERE slug LIKE 'org-flow-%';"
    )
    psql_scalar(
        "DELETE FROM skill_badges WHERE user_id IN "
        "(SELECT user_id FROM users WHERE email LIKE 'test-flow-%@test.local');"
    )
    psql_scalar(
        "DELETE FROM typing_sessions WHERE user_id IN "
        "(SELECT user_id FROM users WHERE email LIKE 'test-flow-%@test.local');"
    )
    psql_scalar("DELETE FROM users WHERE email LIKE 'test-flow-%@test.local';")


def main() -> int:
    run_id = str(int(time.time()))
    email_a = f"test-flow-a-{run_id}@test.local"
    email_b = f"test-flow-b-{run_id}@test.local"

    try:
        # 1. Auth Guard (401 sin token y con token inválido)
        st_no_auth, _ = http_json("GET", f"{API_URL}/v1/users/me/dashboard")
        assert st_no_auth == 401, f"Expected 401 without JWT, got {st_no_auth}"
        st_bad_auth, _ = http_json("GET", f"{API_URL}/v1/users/me/dashboard", token="fake-invalid-jwt")
        assert st_bad_auth == 401, f"Expected 401 with bad JWT, got {st_bad_auth}"
        print("[PASS 1/5] Auth Guard rechaza peticiones sin JWT o con JWT inválido (401)")

        # 2. Merge Guest ACID para Usuario A (2 sesiones)
        _, token_a = signup_test_user(email_a, "Test User A")
        merge_payload = {
            "guest_id": f"guest-test-{run_id}",
            "profile": {
                "profile_id": f"prof-test-{run_id}",
                "physical_standard": "ISO",
                "layout_id": "es-LA-qwerty",
                "charset_mode": "unicode",
                "is_default": True,
            },
            "sessions": [
                {
                    "session_id": f"sess-flow-1-{run_id}",
                    "profile_id": f"prof-test-{run_id}",
                    "capsule_id": "seed-fund-01",
                    "error_policy": "flow",
                    "gross_wpm": 45.0,
                    "net_wpm": 43.0,
                    "accuracy_pct": 96.5,
                    "integrity_score": 0.97,
                    "is_certifiable": True,
                },
                {
                    "session_id": f"sess-flow-2-{run_id}",
                    "profile_id": f"prof-test-{run_id}",
                    "capsule_id": "seed-pos-01",
                    "error_policy": "strict",
                    "gross_wpm": 52.0,
                    "net_wpm": 50.0,
                    "accuracy_pct": 98.0,
                    "integrity_score": 0.99,
                    "is_certifiable": True,
                },
            ],
        }
        st_m1, m1 = http_json("POST", f"{API_URL}/v1/auth/merge-guest", merge_payload, token=token_a)
        assert st_m1 == 200 and m1.get("inserted_count") == 2 and m1.get("skipped_count") == 0, f"Merge 1 failed: {st_m1} {m1}"
        sql_count = int(
            psql_scalar(
                f"SELECT COUNT(*) FROM typing_sessions ts JOIN users u ON u.user_id = ts.user_id WHERE u.email = '{email_a}';"
            )
        )
        assert sql_count == 2, f"Expected 2 rows in PostgreSQL, got {sql_count}"
        print("[PASS 2/5] Merge Guest ACID creó user + profile + 2 sesiones en PostgreSQL")

        # 3. Idempotencia (reintento exacto de merge-guest y POST /v1/sessions)
        st_m2, m2 = http_json("POST", f"{API_URL}/v1/auth/merge-guest", merge_payload, token=token_a)
        assert st_m2 == 200 and m2.get("inserted_count") == 0 and m2.get("skipped_count") == 2, f"Merge retry not idempotent: {m2}"

        sess_req = {
            "session": {
                "session_id": f"sess-flow-3-{run_id}",
                "profile_id": f"prof-test-{run_id}",
                "capsule_id": "seed-code-c-01",
                "error_policy": "flow",
                "gross_wpm": 60.0,
                "net_wpm": 58.0,
                "accuracy_pct": 99.0,
                "integrity_score": 0.98,
                "is_certifiable": True,
            }
        }
        st_s1, s1 = http_json("POST", f"{API_URL}/v1/sessions", sess_req, token=token_a)
        assert st_s1 == 202 and s1.get("deduplicated") is False, f"Session 1 failed: {st_s1} {s1}"
        st_s2, s2 = http_json("POST", f"{API_URL}/v1/sessions", sess_req, token=token_a)
        assert st_s2 == 202 and s2.get("deduplicated") is True, f"Session replay not deduplicated: {s2}"

        sql_count_after = int(
            psql_scalar(
                f"SELECT COUNT(*) FROM typing_sessions ts JOIN users u ON u.user_id = ts.user_id WHERE u.email = '{email_a}';"
            )
        )
        assert sql_count_after == 3, f"Expected 3 rows after idempotent retries, got {sql_count_after}"
        print("[PASS 3/5] Idempotencia validada (0 duplicados en merge-guest y /v1/sessions)")

        # 4. Aislamiento Multi-Usuario (Usuario B no ve sesiones de Usuario A)
        _, token_b = signup_test_user(email_b, "Test User B")
        st_db, dash_b = http_json("GET", f"{API_URL}/v1/users/me/dashboard", token=token_b)
        assert st_db == 200 and dash_b.get("total_sessions") == 0 and len(dash_b.get("recent_sessions", [])) == 0, (
            f"Data leak to User B: {dash_b}"
        )
        print("[PASS 4/5] Aislamiento multi-usuario verificado (Usuario B ve 0 sesiones de A)")

        # 5. Persistencia real tras reiniciar api-go + hidratación de recent_sessions[]
        subprocess.run(["docker", "compose", "restart", "api-go"], check=True, capture_output=True)
        time.sleep(2)
        st_da, dash_a = http_json("GET", f"{API_URL}/v1/users/me/dashboard", token=token_a)
        assert st_da == 200, f"Dashboard A failed after restart: {st_da}"
        assert dash_a.get("total_sessions") == 3, f"Expected 3 sessions after restart, got {dash_a}"
        assert len(dash_a.get("recent_sessions", [])) == 3, f"Expected 3 recent_sessions, got {dash_a}"
        assert set(dash_a.get("completed_capsule_ids", [])) == {
            "seed-fund-01",
            "seed-pos-01",
            "seed-code-c-01",
        }, f"Unexpected completed_capsule_ids: {dash_a}"
        print("[PASS 5/6] Persistencia tras reinicio de api-go + recent_sessions[] verificada (3/3)")

        # 6. Event-Driven Pub/Sub (T-38) -> analytics-py (T-39) -> PostgreSQL weak_key_profiles -> Dashboard
        sess_pubsub_id = f"sess-pubsub-{run_id}"
        pubsub_req = {
            "session": {
                "session_id": sess_pubsub_id,
                "profile_id": f"prof-test-{run_id}",
                "capsule_id": "seed-fund-01",
                "error_policy": "flow",
                "gross_wpm": 54.0,
                "net_wpm": 52.0,
                "accuracy_pct": 98.5,
                "integrity_score": 0.99,
                "is_certifiable": True,
            },
            "keystroke_batch": [
                {
                    "seq_idx": 0,
                    "timestamp_ms": 100.0,
                    "iki_ms": 0.0,
                    "physical_code": "KeyJ",
                    "expected_char": "j",
                    "actual_char": "j",
                    "is_correct": True,
                    "is_dead_key_composed": False,
                    "caret_index": 0,
                },
                {
                    "seq_idx": 1,
                    "timestamp_ms": 215.0,
                    "iki_ms": 115.0,
                    "physical_code": "KeyF",
                    "expected_char": "f",
                    "actual_char": "f",
                    "is_correct": True,
                    "is_dead_key_composed": False,
                    "caret_index": 1,
                },
                {
                    "seq_idx": 2,
                    "timestamp_ms": 665.0,
                    "iki_ms": 450.0,
                    "physical_code": "Semicolon",
                    "expected_char": "ñ",
                    "actual_char": "l",
                    "is_correct": False,
                    "is_dead_key_composed": False,
                    "caret_index": 2,
                },
            ],
        }
        t0 = time.perf_counter()
        st_ps, ps_resp = http_json("POST", f"{API_URL}/v1/sessions", pubsub_req, token=token_a)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        assert st_ps == 202 and ps_resp.get("accepted") is True, f"PubSub session failed: {st_ps} {ps_resp}"
        assert elapsed_ms < 250.0, f"POST /v1/sessions took too long: {elapsed_ms:.1f} ms"
        print(f"[PASS 6/7] Event-Driven Pub/Sub (T-38) aceptó lote no bloqueante ({elapsed_ms:.1f} ms)")

        # 7. analytics-py (T-39) consume Pub/Sub -> calcula weak_key_profiles -> Dashboard devuelve weak_keys[]
        weak_keys: list[dict] = []
        for _ in range(15):
            time.sleep(0.5)
            st_wk, dash_wk = http_json("GET", f"{API_URL}/v1/users/me/dashboard", token=token_a)
            if st_wk == 200 and dash_wk.get("weak_keys"):
                weak_keys = dash_wk["weak_keys"]
                break

        bigram_names = [w.get("bigram_key") for w in weak_keys]
        assert "f->ñ" in bigram_names and "j->f" in bigram_names, (
            f"Expected weak_keys ['f->ñ', 'j->f'] from analytics-py, got {weak_keys}"
        )
        assert bigram_names[0] == "f->ñ", f"Expected slowest/error bigram 'f->ñ' ranked #1, got {weak_keys}"
        print(f"[PASS 7/8] analytics-py (T-39) actualizó weak_key_profiles -> Dashboard ({bigram_names})")

        # 8. Reto de certificación atómico SQL (T-42): 201 Created -> 409 para Usuario B -> 200 OK para A -> 409 replay
        st_ch, ch_data = http_json(
            "POST",
            f"{API_URL}/v1/certifications/challenges",
            {"track_type": "fundamentos", "profile_id": f"prof-test-{run_id}", "ttl_seconds": 120},
            token=token_a,
        )
        assert st_ch == 201 and ch_data.get("challenge_id"), f"Create challenge failed: {st_ch} {ch_data}"
        cid = ch_data["challenge_id"]

        # Usuario B no puede consumir el reto de Usuario A -> 409 Conflict
        st_cb, _ = http_json("POST", f"{API_URL}/v1/certifications/challenges/{cid}/consume", token=token_b)
        assert st_cb == 409, f"Expected 409 for cross-user challenge consume, got {st_cb}"

        # Usuario A consume 1 vez -> 200 OK
        st_ca1, ca1 = http_json("POST", f"{API_URL}/v1/certifications/challenges/{cid}/consume", token=token_a)
        assert st_ca1 == 200 and ca1.get("consumed") is True, f"First consume failed: {st_ca1} {ca1}"

        # Reintento / replay del mismo challenge_id -> 409 Conflict atómico SQL
        st_ca2, _ = http_json("POST", f"{API_URL}/v1/certifications/challenges/{cid}/consume", token=token_a)
        assert st_ca2 == 409, f"Expected 409 Conflict on replay, got {st_ca2}"
        print("[PASS 8/9] Reto de certificación atómico SQL (T-42) validado (201 -> 409 cross-user -> 200 -> 409 replay)")

        # 9. Certificación Ed25519 + Open Badges 3.0 + Anti-Bot IKI (T-43) sobre PostgreSQL JSONB real
        st_ch2, ch2_data = http_json(
            "POST",
            f"{API_URL}/v1/certifications/challenges",
            {"track_type": "fundamentos", "profile_id": f"prof-test-{run_id}", "ttl_seconds": 120},
            token=token_a,
        )
        assert st_ch2 == 201, f"Challenge 2 failed: {st_ch2}"
        human_ikis = [130, 185, 115, 220, 145, 195, 125, 240, 160, 110]
        human_batch = []
        ts_val = 1000.0
        for idx in range(22):
            iki_v = 0.0 if idx == 0 else float(human_ikis[idx % len(human_ikis)])
            ts_val += iki_v
            human_batch.append(
                {
                    "seq_idx": idx,
                    "timestamp_ms": ts_val,
                    "iki_ms": iki_v,
                    "physical_code": "KeyJ",
                    "expected_char": "j",
                    "actual_char": "j",
                    "is_correct": True,
                    "is_dead_key_composed": False,
                    "caret_index": idx,
                }
            )
        st_ver, badge = http_json(
            "POST",
            f"{API_URL}/v1/certifications/verify",
            {
                "challenge_id": ch2_data["challenge_id"],
                "track_type": "fundamentos",
                "physical_standard": "ISO",
                "keystroke_batch": human_batch,
            },
            token=token_a,
        )
        assert st_ver == 201 and badge.get("verified") is True and badge.get("badge_id"), (
            f"Cert verify failed: {st_ver} {badge}"
        )

        # Verificación pública sin JWT (round-trip PostgreSQL JSONB + Ed25519 + 0 PII)
        st_pub, pub_badge = http_json("GET", f"{API_URL}/v1/badges/{badge['badge_id']}/verify")
        assert st_pub == 200 and pub_badge.get("verified") is True, f"Public badge verify failed: {st_pub} {pub_badge}"
        assert email_a not in json.dumps(pub_badge), f"NFR-08 PII leak in public badge: {pub_badge}"

        # Macro bot (IKI fijo 100 ms -> stddev 0) rechazado con 422
        st_ch3, ch3_data = http_json(
            "POST",
            f"{API_URL}/v1/certifications/challenges",
            {"track_type": "fundamentos", "ttl_seconds": 120},
            token=token_a,
        )
        assert st_ch3 == 201
        bot_batch = [
            {
                "seq_idx": idx,
                "timestamp_ms": 1000.0 + idx * 100.0,
                "iki_ms": 0.0 if idx == 0 else 100.0,
                "physical_code": "KeyJ",
                "expected_char": "j",
                "actual_char": "j",
                "is_correct": True,
                "is_dead_key_composed": False,
                "caret_index": idx,
            }
            for idx in range(22)
        ]
        st_bot, _ = http_json(
            "POST",
            f"{API_URL}/v1/certifications/verify",
            {
                "challenge_id": ch3_data["challenge_id"],
                "track_type": "fundamentos",
                "physical_standard": "ISO",
                "keystroke_batch": bot_batch,
            },
            token=token_a,
        )
        assert st_bot == 422, f"Expected 422 for macro bot, got {st_bot}"
        print("[PASS 9/10] Certificación Ed25519 + Open Badges 3.0 + Anti-Bot IKI (T-43) verificada en PostgreSQL JSONB (0 PII)")

        # 10. Paridad de Esquema (10/10 tablas) + Multi-Tenant RBAC (T-49 / BUG-019) en PostgreSQL real
        expected_tables = {
            "certification_challenges",
            "content_capsules",
            "ghost_tracks",
            "keyboard_profiles",
            "organization_members",
            "organizations",
            "skill_badges",
            "typing_sessions",
            "users",
            "weak_key_profiles",
        }
        actual_tables_raw = psql_scalar(
            "SELECT string_agg(table_name, ',') FROM information_schema.tables WHERE table_schema = 'public';"
        )
        actual_tables = set(t.strip() for t in actual_tables_raw.split(",") if t.strip())
        assert expected_tables.issubset(actual_tables), (
            f"Schema drift en PostgreSQL: faltan {sorted(expected_tables - actual_tables)}"
        )

        org_slug = f"org-flow-{run_id}"
        st_org, org_data = http_json(
            "POST",
            f"{API_URL}/v1/orgs",
            {"slug": org_slug, "display_name": "Bootcamp Flow Test", "plan_tier": "bootcamp"},
            token=token_a,
        )
        assert st_org == 201 and org_data.get("org_id"), f"Create org failed: {st_org} {org_data}"
        org_id = org_data["org_id"]

        st_an_a, an_a = http_json("GET", f"{API_URL}/v1/orgs/{org_id}/analytics", token=token_a)
        assert st_an_a == 200 and an_a.get("org_id") == org_id, f"Owner org analytics failed: {st_an_a} {an_a}"

        # Usuario B (externo) bloqueado con 403 Forbidden (aislamiento multi-tenant real en PostgreSQL)
        st_an_b, _ = http_json("GET", f"{API_URL}/v1/orgs/{org_id}/analytics", token=token_b)
        assert st_an_b == 403, f"Expected 403 for outsider on org analytics, got {st_an_b}"
        print("[PASS 10/10] Paridad de esquema (10/10 tablas) + Multi-Tenant RBAC (403) verificados en PostgreSQL real (BUG-019)")

        print("ALL 10 DB + AUTH + PUBSUB + ANALYTICS-PY + CHALLENGES + ED25519 BADGES + MULTI-TENANT TESTS PASSED!")
        return 0
    finally:
        cleanup_test_rows()


if __name__ == "__main__":
    raise SystemExit(main())
