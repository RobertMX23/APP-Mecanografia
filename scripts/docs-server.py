#!/usr/bin/env python3
"""Servidor local de documentación con auto-descubrimiento y live-reload para APP-Mecanografia.

Uso:
  python scripts/docs-server.py --port 8080
  python scripts/docs-server.py --generate-manifest
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

REPO_ROOT = Path(__file__).resolve().parent.parent
DOCS_DIR = REPO_ROOT / "docs"
MANIFEST_OUTPUT = DOCS_DIR / "manifest.json"

VERSION_RE = re.compile(r"\*\*(?:Versi[oó]n|Version):\*\*\s*`?([^`\r\n]+)`?", re.IGNORECASE)
STATUS_RE = re.compile(r"\*\*(?:Estado|Status):\*\*\s*`?([^`\r\n]+)`?", re.IGNORECASE)
UPDATED_RE = re.compile(r"\*\*(?:[UÚ]ltima actualizaci[oó]n|Date):\*\*\s*`?([^`\r\n]+)`?", re.IGNORECASE)
AUTHORS_RE = re.compile(r"\*\*(?:Autores|Authors):\*\*\s*`?([^`\r\n]+)`?", re.IGNORECASE)
CATEGORY_RE = re.compile(r"\*\*(?:Categor[ií]a|Category):\*\*\s*`?([^`\r\n]+)`?", re.IGNORECASE)
HEADING_RE = re.compile(r"^#{1,4}\s+(.+)$")
H1_RE = re.compile(r"^#\s+(.+)$", re.MULTILINE)


def compute_docs_fingerprint() -> str:
    """Calcula una huella determinista de todos los .md bajo docs/."""
    hasher = hashlib.sha256()
    if not DOCS_DIR.exists():
        return hasher.hexdigest()

    md_files = sorted(p for p in DOCS_DIR.rglob("*.md") if p.is_file())
    for md_path in md_files:
        stat = md_path.stat()
        rel = md_path.relative_to(REPO_ROOT).as_posix()
        hasher.update(f"{rel}:{stat.st_mtime_ns}:{stat.st_size}\n".encode("utf-8"))
    return hasher.hexdigest()[:16]


def extract_doc_meta(markdown: str, fallback_label: str) -> dict[str, str]:
    h1_match = H1_RE.search(markdown)
    v_match = VERSION_RE.search(markdown)
    s_match = STATUS_RE.search(markdown)
    u_match = UPDATED_RE.search(markdown)
    c_match = CATEGORY_RE.search(markdown)

    raw_label = h1_match.group(1).strip() if h1_match else fallback_label
    # Acortar prefijos repetitivos para tarjetas limpias
    clean_label = re.sub(r"^Entregable T[eé]cnico\s*", "", raw_label).strip()
    clean_label = re.sub(r"^[—–-]\s*", "", clean_label).strip()

    return {
        "label": clean_label or fallback_label,
        "version": v_match.group(1).strip() if v_match else "v0.0.0",
        "status": s_match.group(1).strip() if s_match else "Draft",
        "updatedAt": u_match.group(1).strip() if u_match else "",
        "category": c_match.group(1).strip() if c_match else "",
    }


def classify_diagram_category(rel_path: str, title: str, diag_type: str, explicit_category: str) -> str:
    """Clasifica cada diagrama en una de las 6 categorías arquitectónicas estándar."""
    if explicit_category:
        return explicit_category

    t = title.lower()
    p = rel_path.lower()

    if "contexto-sistema" in p or "happy-path" in p and "secuencia" not in t:
        return "1. Contexto y Escenarios (C4 L1)"
    if "seguridad" in p or "antifraude" in p or "stride" in t:
        return "6. Seguridad y Gobierno (STRIDE)"
    if "cicd" in p or "despliegue" in p or ("arquitectura polistack" in t and "gcp" in t):
        return "5. Infraestructura Cloud y CI/CD (GCP)"
    if "modelo-datos" in p or "dataflow" in p or diag_type == "erDiagram":
        return "4. Arquitectura de Datos (ERD & Dataflow)"
    if "foundations" in p or "core-hexagonal" in p or diag_type == "classDiagram":
        return "2. Aplicación y Runtime (C4 L2–L3)"
    return "3. Flujos Operativos y Procesos"


def extract_mermaid_blocks(markdown: str, default_title: str) -> list[dict[str, str]]:
    lines = markdown.splitlines()
    blocks: list[dict[str, str]] = []
    last_heading = default_title
    in_block = False
    buf: list[str] = []

    for line in lines:
        if not in_block:
            h_match = HEADING_RE.match(line)
            if h_match:
                last_heading = h_match.group(1).replace("*", "").replace("`", "").strip()
            if re.match(r"^```mermaid\s*$", line.strip(), re.IGNORECASE):
                in_block = True
                buf = []
        else:
            if re.match(r"^```\s*$", line.strip()):
                code = "\n".join(buf).strip()
                non_comment_lines = [
                    ln.strip() for ln in code.splitlines()
                    if ln.strip() and not ln.strip().startswith("%%")
                ]
                first_line = non_comment_lines[0] if non_comment_lines else ""
                diagram_type = first_line.split()[0] if first_line else "mermaid"
                blocks.append(
                    {
                        "title": last_heading,
                        "type": diagram_type,
                        "code": code,
                    }
                )
                in_block = False
                buf = []
            else:
                buf.append(line)

    return blocks


def sort_key_for_doc(rel_path: str) -> tuple[int, str]:
    """Ordena los documentos de arquitectura en una secuencia lógica."""
    priority = {
        "docs/arquitectura/diagramas/contexto-sistema-c4-l1.md": 0,
        "docs/analisis-exploratorio.md": 1,
        "docs/arquitectura/diagramas/flujo-input-board-caret.md": 2,
        "docs/arquitectura/diagramas/foundations-arquitectura-gcp.md": 3,
        "docs/arquitectura/diagramas/user-happy-path.md": 4,
        "docs/arquitectura/diagramas/modelo-datos-erd.md": 5,
        "docs/arquitectura/diagramas/dataflow-progreso-usuario.md": 6,
        "docs/arquitectura/diagramas/core-hexagonal-c4.md": 7,
        "docs/arquitectura/diagramas/cicd-despliegue-gcp.md": 8,
        "docs/arquitectura/diagramas/seguridad-antifraude-iki.md": 9,
    }
    return (priority.get(rel_path, 50), rel_path)


def build_manifest() -> dict[str, Any]:
    fingerprint = compute_docs_fingerprint()
    md_files = sorted(
        (p for p in DOCS_DIR.rglob("*.md") if p.is_file()),
        key=lambda p: sort_key_for_doc(p.relative_to(REPO_ROOT).as_posix()),
    )

    docs_list: list[dict[str, Any]] = []
    diagrams_list: list[dict[str, Any]] = []

    for md_path in md_files:
        rel_path = md_path.relative_to(REPO_ROOT).as_posix()
        rel_folder = md_path.parent.relative_to(DOCS_DIR).as_posix()
        try:
            content = md_path.read_text(encoding="utf-8")
        except Exception:
            continue

        meta = extract_doc_meta(content, md_path.stem)
        blocks = extract_mermaid_blocks(content, meta["label"])

        docs_list.append(
            {
                "path": rel_path,
                "folder": "." if rel_folder == "." else rel_folder,
                "label": meta["label"],
                "version": meta["version"],
                "status": meta["status"],
                "updatedAt": meta["updatedAt"],
                "diagramCount": len(blocks),
            }
        )

        for block in blocks:
            category = classify_diagram_category(
                rel_path, block["title"], block["type"], meta["category"]
            )
            diagrams_list.append(
                {
                    "index": len(diagrams_list),
                    "category": category,
                    "docLabel": meta["label"],
                    "docPath": rel_path,
                    "folder": "." if rel_folder == "." else rel_folder,
                    "version": meta["version"],
                    "docStatus": meta["status"],
                    "updatedAt": meta["updatedAt"],
                    "title": block["title"],
                    "type": block["type"],
                    "code": block["code"],
                }
            )

    return {
        "fingerprint": fingerprint,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "totalDocs": len(docs_list),
        "totalDiagrams": len(diagrams_list),
        "docs": docs_list,
        "diagrams": diagrams_list,
    }


class DocsRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, directory=str(REPO_ROOT), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    def _send_json(self, payload: dict[str, Any], status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/docs-manifest":
            self._send_json(build_manifest())
            return
        if parsed.path == "/api/docs-fingerprint":
            self._send_json({"fingerprint": compute_docs_fingerprint()})
            return
        if parsed.path in ("/", ""):
            self.send_response(302)
            self.send_header("Location", "/docs/")
            self.end_headers()
            return
        super().do_GET()

    def log_message(self, format: str, *args: Any) -> None:
        # Silenciar polling frecuente de fingerprint para logs limpios
        if args and "/api/docs-fingerprint" in str(args[0]):
            return
        super().log_message(format, *args)


def main() -> int:
    parser = argparse.ArgumentParser(description="Servidor auto-actualizable de documentación")
    parser.add_argument("--port", type=int, default=8080, help="Puerto HTTP (default: 8080)")
    parser.add_argument(
        "--generate-manifest",
        action="store_true",
        help="Genera docs/manifest.json estático y termina",
    )
    args = parser.parse_args()

    if args.generate_manifest:
        manifest = build_manifest()
        MANIFEST_OUTPUT.write_text(
            json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        print(
            f"Generado {MANIFEST_OUTPUT.relative_to(REPO_ROOT).as_posix()} "
            f"({manifest['totalDocs']} docs, {manifest['totalDiagrams']} diagramas, "
            f"fingerprint={manifest['fingerprint']})"
        )
        return 0

    server = ThreadingHTTPServer(("127.0.0.1", args.port), DocsRequestHandler)
    print(f"Docs Hub activo en http://localhost:{args.port}/docs/ (auto-descubrimiento + live-reload)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
