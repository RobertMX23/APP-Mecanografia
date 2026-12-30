#!/usr/bin/env python3
"""Motor automático Code -> Diagrama + Versionado SemVer (Living Documentation).

Parsea contracts/sql/001_init.sql y mantiene sincronizado el bloque erDiagram
en docs/arquitectura/diagramas/modelo-datos-erd.md.

Uso:
  python scripts/sync-architecture.py --sync
  python scripts/sync-architecture.py --sync --bump
  python scripts/sync-architecture.py --check
  python scripts/sync-architecture.py --watch
"""

from __future__ import annotations

import argparse
import re
import sys
import time
from datetime import date
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SQL_SOURCE = REPO_ROOT / "contracts" / "sql" / "001_init.sql"
ERD_TARGET = REPO_ROOT / "docs" / "arquitectura" / "diagramas" / "modelo-datos-erd.md"

START_MARKER = "<!-- AUTO-GENERATED:ERD:START -->"
END_MARKER = "<!-- AUTO-GENERATED:ERD:END -->"

TABLE_RE = re.compile(
    r"CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s*\((.*?)\)\s*;",
    re.IGNORECASE | re.DOTALL,
)
REF_RE = re.compile(r"REFERENCES\s+(\w+)\s*\(\s*(\w+)\s*\)", re.IGNORECASE)
VERSION_RE = re.compile(r"(\*\*Versi[oó]n:\*\*\s*`?)v(\d+)\.(\d+)\.(\d+)(`?)", re.IGNORECASE)
UPDATED_RE = re.compile(r"(\*\*[UÚ]ltima actualizaci[oó]n:\*\*\s*`?)([^`\r\n]+)(`?)", re.IGNORECASE)


def normalize_sql_type(raw_type: str) -> str:
    base = raw_type.split("(")[0].strip().lower()
    mapping = {
        "uuid": "uuid",
        "varchar": "string",
        "text": "text",
        "boolean": "boolean",
        "smallint": "int",
        "integer": "int",
        "int": "int",
        "real": "float",
        "double": "float",
        "numeric": "float",
        "jsonb": "json",
        "json": "json",
        "timestamptz": "timestamp",
        "timestamp": "timestamp",
    }
    return mapping.get(base, base)


def parse_sql_schema(sql_text: str) -> tuple[list[dict], list[tuple[str, str, str]]]:
    tables: list[dict] = []
    relations: list[tuple[str, str, str]] = []

    for match in TABLE_RE.finditer(sql_text):
        table_name = match.group(1).upper()
        body = match.group(2)
        columns: list[dict] = []
        composite_pks: set[str] = set()

        for raw_line in body.splitlines():
            line = raw_line.strip().rstrip(",")
            if not line or line.startswith("--"):
                continue

            pk_match = re.match(r"PRIMARY\s+KEY\s*\(([^)]+)\)", line, re.IGNORECASE)
            if pk_match:
                for col in pk_match.group(1).split(","):
                    composite_pks.add(col.strip())
                continue

            if re.match(r"(CONSTRAINT|FOREIGN\s+KEY|UNIQUE|CHECK)\b", line, re.IGNORECASE):
                continue

            parts = line.split()
            if len(parts) < 2:
                continue

            col_name = parts[0]
            col_type = normalize_sql_type(parts[1])
            flags: list[str] = []

            if re.search(r"\bPRIMARY\s+KEY\b", line, re.IGNORECASE):
                flags.append("PK")
            ref_match = REF_RE.search(line)
            if ref_match:
                flags.append("FK")
                parent_table = ref_match.group(1).upper()
                relations.append((parent_table, table_name, col_name))
            if re.search(r"\bUNIQUE\b", line, re.IGNORECASE) and "PK" not in flags:
                flags.append("UK")

            columns.append({"name": col_name, "type": col_type, "flags": flags})

        for col in columns:
            if col["name"] in composite_pks and "PK" not in col["flags"]:
                col["flags"].insert(0, "PK")

        tables.append({"name": table_name, "columns": columns})

    return tables, relations


def render_mermaid_erd(tables: list[dict], relations: list[tuple[str, str, str]]) -> str:
    lines: list[str] = ["```mermaid", "erDiagram"]

    # Relaciones generadas desde FOREIGN KEY en 001_init.sql
    for parent, child, fk_col in relations:
        lines.append(f'    {parent} ||--o{{ {child} : "{fk_col}"')

    # Relación analítica hacia BigQuery (ADR-0004: Pub/Sub -> BigQuery)
    lines.append('    TYPING_SESSIONS ||--o{ KEYSTROKE_EVENT_BQ : "pubsub_to_bigquery"')
    lines.append("")

    # Entidades generadas desde 001_init.sql
    for table in tables:
        lines.append(f"    {table['name']} {{")
        for col in table["columns"]:
            flag_str = f" {','.join(col['flags'])}" if col["flags"] else ""
            lines.append(f"        {col['type']} {col['name']}{flag_str}")
        lines.append("    }")
        lines.append("")

    # Entidad analítica en BigQuery (fuera de Cloud SQL)
    lines.extend(
        [
            "    KEYSTROKE_EVENT_BQ {",
            '        uuid session_id FK "BigQuery particionado"',
            "        int seq_idx",
            "        float timestamp_ms",
            "        float iki_ms",
            "        string physical_code",
            "        string expected_char",
            "        string actual_char",
            "        boolean is_correct",
            "        boolean is_dead_key_composed",
            "        int caret_index",
            "    }",
            "```",
        ]
    )
    return "\n".join(lines)


def bump_patch_version(markdown: str) -> tuple[str, str]:
    new_version = "v1.0.1"

    def _repl_ver(m: re.Match) -> str:
        nonlocal new_version
        major, minor, patch = int(m.group(2)), int(m.group(3)), int(m.group(4)) + 1
        new_version = f"v{major}.{minor}.{patch}"
        return f"{m.group(1)}{new_version}{m.group(5)}"

    updated = VERSION_RE.sub(_repl_ver, markdown, count=1)
    today = date.today().isoformat()
    updated = UPDATED_RE.sub(rf"\g<1>{today}\g<3>", updated, count=1)

    changelog_row = (
        f"| `{new_version}` | {today} | Baseline | "
        f"Sincronización automática del ERD desde `contracts/sql/001_init.sql` (`sync-architecture.py`). |"
    )
    if changelog_row not in updated:
        updated = updated.rstrip() + "\n" + changelog_row + "\n"

    return updated, new_version


def sync_erd(check_only: bool = False, auto_bump: bool = False) -> int:
    if not SQL_SOURCE.exists():
        print(f"ERROR: No existe {SQL_SOURCE}", file=sys.stderr)
        return 1
    if not ERD_TARGET.exists():
        print(f"ERROR: No existe {ERD_TARGET}", file=sys.stderr)
        return 1

    sql_text = SQL_SOURCE.read_text(encoding="utf-8")
    md_text = ERD_TARGET.read_text(encoding="utf-8")

    if START_MARKER not in md_text or END_MARKER not in md_text:
        print(f"ERROR: Faltan marcadores {START_MARKER} / {END_MARKER} en {ERD_TARGET}", file=sys.stderr)
        return 1

    tables, relations = parse_sql_schema(sql_text)
    generated_block = f"{START_MARKER}\n{render_mermaid_erd(tables, relations)}\n{END_MARKER}"

    pattern = re.compile(
        re.escape(START_MARKER) + r"[\s\S]*?" + re.escape(END_MARKER),
        re.MULTILINE,
    )
    new_md = pattern.sub(generated_block, md_text, count=1)

    if new_md == md_text:
        print(f"OK: {ERD_TARGET.relative_to(REPO_ROOT).as_posix()} ya está sincronizado con 001_init.sql ({len(tables)} tablas SQL + BigQuery).")
        return 0

    if check_only:
        print(
            f"DESINCRONIZADO: {ERD_TARGET.relative_to(REPO_ROOT).as_posix()} no coincide con "
            f"{SQL_SOURCE.relative_to(REPO_ROOT).as_posix()}. Ejecuta: python scripts/sync-architecture.py --sync",
            file=sys.stderr,
        )
        return 1

    new_ver = None
    if auto_bump:
        new_md, new_ver = bump_patch_version(new_md)

    ERD_TARGET.write_text(new_md, encoding="utf-8")
    ver_note = f" -> {new_ver}" if new_ver else ""
    print(f"SINCRONIZADO: {ERD_TARGET.relative_to(REPO_ROOT).as_posix()} actualizado ({len(tables)} tablas SQL + BigQuery{ver_note}).")
    return 0


def watch_loop() -> int:
    print(f"Watching {SQL_SOURCE.relative_to(REPO_ROOT).as_posix()} -> {ERD_TARGET.relative_to(REPO_ROOT).as_posix()} (Ctrl+C para salir)...")
    last_mtime = 0
    try:
        while True:
            if SQL_SOURCE.exists():
                mtime = SQL_SOURCE.stat().st_mtime_ns
                if mtime != last_mtime:
                    last_mtime = mtime
                    sync_erd(check_only=False, auto_bump=True)
            time.sleep(1.5)
    except KeyboardInterrupt:
        print("\nWatcher detenido.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Motor automático Code -> Diagrama + SemVer")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--sync", action="store_true", help="Sincroniza el ERD desde 001_init.sql")
    group.add_argument("--check", action="store_true", help="Verifica sincronía sin modificar archivos (para CI)")
    group.add_argument("--watch", action="store_true", help="Observa cambios en 001_init.sql y auto-sincroniza")
    parser.add_argument("--bump", action="store_true", help="Incrementa versión PATCH SemVer si hubo cambios")
    args = parser.parse_args()

    if args.watch:
        return watch_loop()
    return sync_erd(check_only=args.check, auto_bump=args.bump)


if __name__ == "__main__":
    sys.exit(main())
