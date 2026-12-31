#!/usr/bin/env python3
r"""
Validador determinista y falseable (V&V) de documentación PM en docs/pm/.

Verifica 4 bloques sin subjetividad (exit 0 = PASS, exit 1 = FAIL):
  V&V-1: Esquema exacto de 7 columnas en sprint-*.md y Plan Maestro Sec. 3-6,
         y 6 columnas en Catálogo T-01..T-50 (Sec. 8).
  V&V-2: Existencia real en Git (git cat-file -t <sha>) de los commits SHA
         de cierre citados en cada sprint completado.
  V&V-3: Consistencia cruzada entre Plan Maestro, sprints y registro-bugs-fixes.md
         (enlaces válidos, cero BUG-01 legacy, estado Sprint 3.5, cuadre Sec. 2 vs Sec. 8).
  V&V-4: Metadatos SemVer, versión vigente de AGENTS.md y presencia de la versión
         del encabezado dentro de ## Historial de Cambios.

Uso:
  .\.venv\Scripts\python.exe scripts/validate-pm-docs.py
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PM_DIR = ROOT / "docs" / "pm"
AGENTS_PATH = ROOT / "AGENTS.md"
PLAN_PATH = PM_DIR / "plan-desarrollo-sprints.md"
BUGS_PATH = PM_DIR / "registro-bugs-fixes.md"

EXPECTED_SPRINT_COLS = [
    "#",
    "IDs Plan Maestro",
    "Etiqueta",
    "Bloque",
    "Tareas concretas",
    "Estado",
    "Criterio de Aceptación (*Definition of Done*)",
]

EXPECTED_PLAN_SLICE_COLS = [
    "ID",
    "Etiqueta",
    "Subtarea / Vertical Slice",
    "Estado",
    "Archivos de Referencia (Entrada)",
    "Salida — **Crear / Editar**",
    "Microtareas / DoD (Validación)",
]

EXPECTED_CATALOG_COLS = [
    "ID",
    "Etiqueta",
    "Tarea / Subtarea",
    "Dep.",
    "Referencia",
    "Estado",
]

EXPECTED_PLAYBOOK_COLS = [
    "ID",
    "Disciplina",
    "Comando Antigravity",
    "Requiere Skill / Plugin",
    "Ganancia / Desempeño esperado",
    "Verificación clave (V&V)",
]

MIN_AGENTS_VER = (1, 2, 0)


def parse_semver(ver: str) -> tuple[int, int, int]:
    m = re.match(r"^v(\d+)\.(\d+)\.(\d+)$", ver.strip())
    return (int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else (0, 0, 0)


def parse_md_row(line: str) -> list[str]:
    stripped = line.strip()
    if stripped.startswith("|"):
        stripped = stripped[1:]
    if stripped.endswith("|"):
        stripped = stripped[:-1]
    return [cell.strip() for cell in stripped.split("|")]


def extract_tables_by_section(text: str) -> list[tuple[str, list[str], list[list[str]]]]:
    """Retorna lista de (encabezado_seccion, columnas, filas) para cada tabla Markdown."""
    lines = text.splitlines()
    current_heading = ""
    tables: list[tuple[str, list[str], list[list[str]]]] = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith("#"):
            current_heading = line
            i += 1
            continue
        if (
            line.startswith("|")
            and i + 1 < len(lines)
            and re.match(r"^\|[\s:\-\|]+\|$", lines[i + 1].strip())
        ):
            cols = parse_md_row(line)
            i += 2
            rows: list[list[str]] = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(parse_md_row(lines[i]))
                i += 1
            tables.append((current_heading, cols, rows))
            continue
        i += 1
    return tables


def get_agents_version() -> str:
    text = AGENTS_PATH.read_text(encoding="utf-8")
    m = re.search(r"\*\*Versión:\*\*\s*`(v\d+\.\d+\.\d+)`", text)
    return m.group(1) if m else "v1.2.0"


def git_commit_exists(sha: str) -> bool:
    proc = subprocess.run(
        ["git", "cat-file", "-t", sha],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    return proc.returncode == 0 and proc.stdout.strip() == "commit"


def validate_metadata(path: Path, text: str, agents_ver: str, errors: list[str]) -> tuple[str, str]:
    rel = path.relative_to(ROOT).as_posix()
    required_fields = ["Proyecto", "Versión", "Estado", "Autores", "Última actualización"]
    for field in required_fields:
        if not re.search(rf"\*\*{re.escape(field)}:\*\*", text):
            errors.append(f"[V&V-4] {rel}: falta metadato obligatorio '**{field}:**'")

    m_ver = re.search(r"\*\*Versión:\*\*\s*`(v\d+\.\d+\.\d+)`", text)
    m_state = re.search(r"\*\*Estado:\*\*\s*`([^`]+)`", text)
    version = m_ver.group(1) if m_ver else ""
    state = m_state.group(1) if m_state else ""

    if version:
        hist_idx = text.find("## Historial de Cambios")
        if hist_idx == -1:
            errors.append(f"[V&V-4] {rel}: falta sección '## Historial de Cambios'")
        elif f"`{version}`" not in text[hist_idx:]:
            errors.append(
                f"[V&V-4] {rel}: versión del encabezado {version} no figura en ## Historial de Cambios"
            )

    if path.name.startswith("sprint-"):
        m_agents = re.search(r"AGENTS\.md\]\([^)]+\)\s*\(`(v\d+\.\d+\.\d+)`\)", text)
        if not m_agents:
            errors.append(f"[V&V-4] {rel}: falta referencia con versión a AGENTS.md (`{agents_ver}`)")
        elif parse_semver(m_agents.group(1)) < MIN_AGENTS_VER:
            errors.append(
                f"[V&V-4] {rel}: referencia AGENTS.md obsoleta ({m_agents.group(1)} < v1.2.0)"
            )

    return version, state


def main() -> int:
    errors: list[str] = []
    agents_ver = get_agents_version()

    # Cargar IDs válidos de bugs desde registro-bugs-fixes.md
    bugs_text = BUGS_PATH.read_text(encoding="utf-8")
    valid_bugs = set(re.findall(r"\bBUG-\d{3}\b", bugs_text))

    # 1. Validar todos los docs/pm/sprint-*.md
    sprint_files = sorted(PM_DIR.glob("sprint-*.md"))
    sprint_states: dict[str, str] = {}

    for sp in sprint_files:
        rel = sp.relative_to(ROOT).as_posix()
        text = sp.read_text(encoding="utf-8")
        _, state = validate_metadata(sp, text, agents_ver, errors)
        sprint_states[sp.name] = state

        tables = extract_tables_by_section(text)
        sec2_tables = [
            (h, c, r) for (h, c, r) in tables if re.match(r"^##\s+2\.\s+Tablero de Tareas", h)
        ]
        if not sec2_tables:
            errors.append(
                f"[V&V-1] {rel}: falta sección '## 2. Tablero de Tareas...' con tabla estándar de 7 columnas"
            )
        else:
            _, cols, rows = sec2_tables[0]
            if cols != EXPECTED_SPRINT_COLS:
                errors.append(
                    f"[V&V-1] {rel}: columnas de Sec. 2 no coinciden.\n"
                    f"        Actual  ({len(cols)}): {cols}\n"
                    f"        Esperado({len(EXPECTED_SPRINT_COLS)}): {EXPECTED_SPRINT_COLS}"
                )
            if not rows:
                errors.append(f"[V&V-1] {rel}: tabla de Sec. 2 no tiene filas")

        # V&V-2: Evidencia de Cierre + Commits SHA reales en Git
        if state.lower() == "completado":
            m_sec3 = re.search(r"##\s+3\.\s+Evidencia de[^\n]*\n(.*?)(?=\n##\s+|\Z)", text, re.S)
            if not m_sec3:
                errors.append(
                    f"[V&V-2] {rel}: sprint Completado requiere sección '## 3. Evidencia de ...'"
                )
            else:
                sec3_body = m_sec3.group(1)
                commit_lines = [
                    ln for ln in sec3_body.splitlines() if "commit" in ln.lower()
                ]
                shas: list[str] = []
                for ln in commit_lines:
                    shas.extend(re.findall(r"`([0-9a-f]{7,40})`", ln))
                if not shas:
                    errors.append(
                        f"[V&V-2] {rel}: sección 3 de Evidencia no lista commits SHA de cierre verificables"
                    )
                else:
                    for sha in shas:
                        if not git_commit_exists(sha):
                            errors.append(
                                f"[V&V-2] {rel}: commit SHA `{sha}` NO existe en el repositorio Git"
                            )

        # V&V-5: Matriz de Ejecución Agéntica obligatoria en sprints Fase 2+ (sprint-05 en adelante)
        m_snum = re.match(r"^sprint-(\d+)", sp.name)
        if m_snum and int(m_snum.group(1)) >= 5:
            sec4_tables = [
                (h, c, r)
                for (h, c, r) in tables
                if re.match(r"^##\s+4\.\s+Matriz de Ejecuci[oó]n Ag[eé]ntica", h)
            ]
            if not sec4_tables:
                errors.append(
                    f"[V&V-5] {rel}: sprint Fase 2+ requiere '## 4. Matriz de Ejecución Agéntica' (6 columnas)"
                )
            else:
                _, p_cols, p_rows = sec4_tables[0]
                if p_cols != EXPECTED_PLAYBOOK_COLS:
                    errors.append(
                        f"[V&V-5] {rel}: columnas de Sec. 4 no coinciden.\n"
                        f"        Actual  ({len(p_cols)}): {p_cols}\n"
                        f"        Esperado({len(EXPECTED_PLAYBOOK_COLS)}): {EXPECTED_PLAYBOOK_COLS}"
                    )
                if sec2_tables:
                    sec2_ids = set(
                        re.findall(r"\bT-\d{2}\b", " ".join(r[1] for r in sec2_tables[0][2] if len(r) > 1))
                    )
                    sec4_ids = set(
                        re.findall(r"\bT-\d{2}\b", " ".join(r[0] for r in p_rows if r))
                    )
                    missing_ids = sorted(sec2_ids - sec4_ids)
                    if missing_ids:
                        errors.append(
                            f"[V&V-5] {rel}: IDs de Sec. 2 faltantes en Sec. 4 (Playbook Agéntico): {missing_ids}"
                        )

        # V&V-3: Cero IDs legacy BUG-01..BUG-99 (2 dígitos) y existencia en registro-bugs-fixes.md
        legacy_bugs = sorted(set(re.findall(r"\bBUG-\d{2}\b", text)))
        if legacy_bugs:
            errors.append(
                f"[V&V-3] {rel}: usa IDs de bug legacy de 2 dígitos {legacy_bugs} (usar formato BUG-XXX)"
            )
        cited_bugs = sorted(set(re.findall(r"\bBUG-\d{3}\b", text)))
        for bug_id in cited_bugs:
            if bug_id not in valid_bugs:
                errors.append(
                    f"[V&V-3] {rel}: cita `{bug_id}` que no existe en registro-bugs-fixes.md"
                )

    # 2. Validar docs/pm/plan-desarrollo-sprints.md
    plan_text = PLAN_PATH.read_text(encoding="utf-8")
    plan_rel = PLAN_PATH.relative_to(ROOT).as_posix()
    validate_metadata(PLAN_PATH, plan_text, agents_ver, errors)

    plan_tables = extract_tables_by_section(plan_text)

    # V&V-1 en Sec. 3, 4, 5 y 6 (Sprints 1..4)
    for sprint_num in (1, 2, 3, 4):
        heading_prefix = f"## {sprint_num + 2}. SPRINT {sprint_num}"
        matching = [(h, c, r) for (h, c, r) in plan_tables if h.startswith(heading_prefix)]
        if not matching:
            errors.append(f"[V&V-1] {plan_rel}: falta tabla en sección '{heading_prefix}'")
        else:
            _, cols, _ = matching[0]
            if cols != EXPECTED_PLAN_SLICE_COLS:
                errors.append(
                    f"[V&V-1] {plan_rel} ({heading_prefix}): columnas no coinciden.\n"
                    f"        Actual  ({len(cols)}): {cols}\n"
                    f"        Esperado({len(EXPECTED_PLAN_SLICE_COLS)}): {EXPECTED_PLAN_SLICE_COLS}"
                )

        # V&V-3: Enlace al tablero operativo ./sprint-0N.md
        expected_link = f"./sprint-0{sprint_num}.md"
        if expected_link not in plan_text:
            errors.append(
                f"[V&V-3] {plan_rel}: falta enlace al tablero operativo `{expected_link}`"
            )

    # V&V-1 en Sec. 8 (Catálogo T-01..T-50)
    catalog_tables = [
        (h, c, r)
        for (h, c, r) in plan_tables
        if h.startswith("### Sprint ") or h.startswith("### Fase ")
    ]
    total_done_sec8 = 0
    for h, cols, rows in catalog_tables:
        if cols != EXPECTED_CATALOG_COLS:
            errors.append(
                f"[V&V-1] {plan_rel} ({h}): columnas de catálogo no coinciden: {cols}"
            )
        for row in rows:
            if len(row) >= 6 and "✅ Hecho" in row[5]:
                total_done_sec8 += 1

    # V&V-3: Enlaces ./sprint-*.md deben existir y coherencia de estado Sprint 3.5
    for link in set(re.findall(r"\(\./(sprint-[^)]+\.md)\)", plan_text)):
        if not (PM_DIR / link).exists():
            errors.append(f"[V&V-3] {plan_rel}: enlace roto `./{link}`")

    if sprint_states.get("sprint-03.5-catalogo-vistas.md", "").lower() == "completado":
        if "sprint-03.5-catalogo-vistas.md" in plan_text and "Planificado / Backlog" in plan_text:
            errors.append(
                f"[V&V-3] {plan_rel}: sprint-03.5 ya está Completado, pero aún aparece como 'Planificado / Backlog'"
            )

    # V&V-3: Cuadre de tareas completadas Sec. 2 vs Sec. 8
    sec2_match = [(h, c, r) for (h, c, r) in plan_tables if h.startswith("## 2. Cuadre")]
    if sec2_match:
        sec2_done = 0
        for row in sec2_match[0][2]:
            m_cnt = re.search(r"`(\d+)/(\d+)` tareas", row[3] if len(row) > 3 else "")
            if m_cnt:
                sec2_done += int(m_cnt.group(1))
        if sec2_done != total_done_sec8:
            errors.append(
                f"[V&V-3] {plan_rel}: cuadre Sec. 2 ({sec2_done} hechas) != Sec. 8 ({total_done_sec8} hechas)"
            )

    # Reporte final
    if errors:
        print(f"=== V&V PM DOCS: FAIL ({len(errors)} errores detectados) ===")
        for idx, err in enumerate(errors, 1):
            print(f"{idx:2d}. {err}")
        return 1

    print(
        f"=== V&V PM DOCS: PASS (0 errores | {len(sprint_files)} sprints + Plan Maestro | "
        f"{total_done_sec8}/50 tareas cuadradas | AGENTS {agents_ver}) ==="
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
