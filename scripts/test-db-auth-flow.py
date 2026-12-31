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

import json
import subprocess
import sys
import time
import urllib.error
import urllib.request

AUTH_URL = "http://localhost:9099"
API_URL = "http://localhost:8081"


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
    # typing_sessions.profile_id no tiene ON DELETE CASCADE en 001_init.sql:
    # eliminar primero typing_sessions de usuarios test-flow-* y luego users.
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
        print("[PASS 5/5] Persistencia tras reinicio de api-go + recent_sessions[] verificada (3/3)")

        print("ALL 5 DB + AUTH INTEGRATION FLOW TESTS PASSED!")
        return 0
    finally:
        cleanup_test_rows()


if __name__ == "__main__":
    raise SystemExit(main())
