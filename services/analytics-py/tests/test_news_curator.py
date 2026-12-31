"""
Unit & contract tests for T-40 Daily News Curator (40-70 words, NFC/ASCII, capsule.schema.json).
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess
import sys
import unicodedata

from analytics_py.news_curator import (
    MAX_WORDS,
    MIN_WORDS,
    RawNewsArticle,
    curate_article,
    parse_rss_xml,
    validate_capsule_schema,
)

SAMPLE_RSS = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Tech Daily</title>
    <item>
      <title>Ingeniería Cloud &amp; “Arquitectura Local-First” 🚀</title>
      <description><![CDATA[
        <p>Los equipos modernos de ingeniería en Latinoamérica adoptan arquitecturas híbridas que combinan
        ejecución local de baja latencia en el navegador con servicios en la nube orientados a eventos.
        Esta práctica mejora la precisión, reduce costos operativos con escalado a cero y garantiza una
        experiencia fluida incluso cuando la conexión de red falla temporalmente. Más detalles en
        https://example.com/articulo-completo donde se analizan métricas reales de rendimiento,
        observabilidad distribuida y pruebas automatizadas en entornos reproducibles de desarrollo.</p>
      ]]></description>
    </item>
    <item>
      <title>Nota muy corta</title>
      <description>Solo diez palabras para verificar que el filtro rechaza textos breves.</description>
    </item>
  </channel>
</rss>
"""


def test_parse_rss_and_curate_article_enforces_40_to_70_words_and_nfc() -> None:
    articles = parse_rss_xml(SAMPLE_RSS, topic="cloud", language="es", date_iso="2026-12-31")
    assert len(articles) == 2

    cap = curate_article(articles[0], charset_mode="unicode")
    assert cap is not None
    validate_capsule_schema(cap)

    raw = str(cap["rawTextNfc"])
    words = raw.split()
    assert MIN_WORDS <= len(words) <= MAX_WORDS, f"Expected 40..70 words, got {len(words)}"
    assert "<p>" not in raw and "https://" not in raw and "🚀" not in raw
    assert unicodedata.normalize("NFC", raw) == raw
    assert cap["trackType"] == "noticias"
    assert str(cap["capsuleId"]).startswith("news-2026-12-31-cloud-")

    # Second article (< 40 words) must be skipped cleanly
    assert curate_article(articles[1], charset_mode="unicode") is None


def test_curate_article_ascii_mode_strips_diacritics_to_strict_ascii() -> None:
    body = " ".join(["programación", "rápida", "código", "precisión", "diseño"] * 12)
    art = RawNewsArticle(
        title="Diseño técnico en España y México",
        body=body,
        topic="dev",
        language="es",
        date_iso="2026-12-31",
    )
    cap = curate_article(art, charset_mode="ascii")
    assert cap is not None
    validate_capsule_schema(cap)
    raw = str(cap["rawTextNfc"])
    assert all(32 <= ord(ch) <= 126 for ch in raw)
    assert MIN_WORDS <= len(raw.split()) <= MAX_WORDS


def test_cli_curate_stdin_to_stdout_pipe() -> None:
    repo_root = Path(__file__).resolve().parents[3]
    env = dict(os.environ)
    env["PYTHONPATH"] = str(repo_root / "services" / "analytics-py" / "src")

    proc = subprocess.run(
        [sys.executable, "-m", "analytics_py.cli", "--curate-stdin", "--topic", "cloud"],
        input=SAMPLE_RSS,
        text=True,
        capture_output=True,
        env=env,
        check=True,
    )
    data = json.loads(proc.stdout)
    assert isinstance(data, list) and len(data) == 1
    validate_capsule_schema(data[0])
    assert MIN_WORDS <= len(data[0]["rawTextNfc"].split()) <= MAX_WORDS
