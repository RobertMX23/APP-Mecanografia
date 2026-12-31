#!/usr/bin/env python3
"""
Smoke test end-to-end para entornos dev / staging de APP-Mecanografia (Sprint 4 — T-37).
Usa 100% biblioteca estándar de Python (0 dependencias externas).

Uso:
  python scripts/smoke-test-staging.py --api-url https://api-staging.example.com --web-url https://staging.example.com
"""

from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request


def check_endpoint(url: str, expected_status: int = 200, require_json: bool = False) -> tuple[bool, str]:
    t0 = time.perf_counter()
    req = urllib.request.Request(url, headers={"User-Agent": "app-mecanografia-smoke/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            elapsed_ms = (time.perf_counter() - t0) * 1000.0
            body = resp.read().decode("utf-8", errors="replace")
            if resp.status != expected_status:
                return False, f"FAIL {url}: status={resp.status} (expected {expected_status}) [{elapsed_ms:.0f} ms]"
            if require_json:
                json.loads(body)
            return True, f"OK   {url}: status={resp.status} [{elapsed_ms:.0f} ms]"
    except urllib.error.HTTPError as exc:
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        if exc.code == expected_status:
            return True, f"OK   {url}: status={exc.code} (expected) [{elapsed_ms:.0f} ms]"
        return False, f"FAIL {url}: HTTP {exc.code} [{elapsed_ms:.0f} ms]"
    except Exception as exc:  # noqa: BLE001
        return False, f"FAIL {url}: {exc}"


def main() -> int:
    parser = argparse.ArgumentParser(description="Smoke test HTTP para staging/dev de APP-Mecanografia")
    parser.add_argument("--api-url", required=True, help="URL base de services/api-go")
    parser.add_argument("--web-url", required=True, help="URL base de apps/web (Cloud CDN)")
    args = parser.parse_args()

    api = args.api_url.rstrip("/")
    web = args.web_url.rstrip("/")

    checks = [
        (f"{web}/", 200, False),
        (f"{api}/healthz", 200, True),
        (f"{api}/v1/capsules?track=fundamentos", 200, True),
        (f"{api}/v1/users/me/dashboard", 401, True),
    ]

    all_ok = True
    for url, status, is_json in checks:
        ok, msg = check_endpoint(url, expected_status=status, require_json=is_json)
        print(msg)
        if not ok:
            all_ok = False

    if not all_ok:
        print("SMOKE TEST FAILED", file=sys.stderr)
        return 1

    print("ALL SMOKE TESTS PASSED (v1.0.0-mvp)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
