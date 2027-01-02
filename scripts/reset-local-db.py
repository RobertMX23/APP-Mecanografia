#!/usr/bin/env python3
r"""Limpia en 1 segundo todas las tablas de progreso en PostgreSQL local (app_mecanografia)
conservando las 6 content_capsules semilla y la cuenta del Emulador Firebase Auth.

Uso:
  .\.venv\Scripts\python.exe scripts/reset-local-db.py
"""

from __future__ import annotations

import subprocess
import sys

TRUNCATE_SQL = """
TRUNCATE TABLE
  organization_members,
  organizations,
  skill_badges,
  certification_challenges,
  ghost_tracks,
  weak_key_profiles,
  typing_sessions,
  keyboard_profiles,
  users
RESTART IDENTITY CASCADE;
"""

COUNT_SQL = """
SELECT table_name,
       (xpath('/row/cnt/text()', query_to_xml(
         format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name),
         false, true, ''
       )))[1]::text::int AS filas
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
"""


def main() -> int:
    print("Limpiando tablas de progreso en app-mecanografia-postgres (conservando content_capsules)...")
    res = subprocess.run(
        [
            "docker",
            "exec",
            "app-mecanografia-postgres",
            "psql",
            "-U",
            "app_user",
            "-d",
            "app_mecanografia",
            "-v",
            "ON_ERROR_STOP=1",
            "-c",
            TRUNCATE_SQL,
        ],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        print(f"ERROR al limpiar PostgreSQL:\n{res.stderr}", file=sys.stderr)
        return res.returncode

    cnt = subprocess.run(
        [
            "docker",
            "exec",
            "app-mecanografia-postgres",
            "psql",
            "-U",
            "app_user",
            "-d",
            "app_mecanografia",
            "-c",
            COUNT_SQL,
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    print(cnt.stdout.strip())
    print("\nOK: PostgreSQL local limpio (content_capsules y Firebase Auth intactos).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
