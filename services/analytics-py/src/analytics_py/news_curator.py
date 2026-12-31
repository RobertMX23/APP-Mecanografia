"""
Daily News Curator for APP-Mecanografia (T-40 — Fase 2).

Transforms raw RSS/Atom articles or plain text into clean, typeable ContentCapsule JSONs
strictly compliant with contracts/schemas/capsule.schema.json:
- Strips HTML tags, URLs, and untypeable symbols/emojis.
- Normalizes typography (smart quotes -> ASCII quotes, em-dash -> hyphen) and Unicode NFC.
- Trims cleanly to 40–70 words without breaking mid-word (returns None if < 40 words).
- Validates all 9 required fields of capsule.schema.json (additionalProperties=false).

@adr ADR-0003, ADR-0006
@contract contracts/schemas/capsule.schema.json
"""

from __future__ import annotations

from dataclasses import dataclass
import hashlib
import html
import re
import unicodedata
import xml.etree.ElementTree as ET

MIN_WORDS = 40
MAX_WORDS = 70
ALLOWED_LANGUAGES = {"es", "en", "bilingual"}
ALLOWED_CHARSETS = {"ascii", "unicode"}
ALLOWED_SYNTAX_HINTS = {"plain", "c", "cpp", "lisp", "json", "cli", "prompt"}

HTML_TAG_RE = re.compile(r"<[^>]+>")
URL_RE = re.compile(r"https?://\S+")
WHITESPACE_RE = re.compile(r"\s+")
# Keep letters (incl. Spanish/Latin accents), digits, spaces, and standard keyboard punctuation
ALLOWED_UNICODE_RE = re.compile(r"[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ.,;:!?¡¿()\"'\-\s]")

TYPO_MAP = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u2026": "...",
        "\u00a0": " ",
    }
)


@dataclass(frozen=True)
class RawNewsArticle:
    title: str
    body: str
    topic: str = "tecnologia"
    language: str = "es"
    date_iso: str = "2026-12-31"


def clean_news_text(raw: str, charset_mode: str = "unicode") -> str:
    """Strips HTML/URLs, normalizes smart punctuation and Unicode NFC (or strict ASCII)."""
    unescaped = html.unescape(raw or "")
    no_tags = HTML_TAG_RE.sub(" ", unescaped)
    no_urls = URL_RE.sub(" ", no_tags)
    normalized = unicodedata.normalize("NFC", no_urls.translate(TYPO_MAP))
    if charset_mode == "ascii":
        decomposed = unicodedata.normalize("NFKD", normalized)
        ascii_only = "".join(ch for ch in decomposed if 32 <= ord(ch) <= 126)
        cleaned = WHITESPACE_RE.sub(" ", ascii_only).strip()
    else:
        filtered = ALLOWED_UNICODE_RE.sub(" ", normalized)
        cleaned = WHITESPACE_RE.sub(" ", filtered).strip()
    return cleaned


def trim_to_word_range(text: str, min_words: int = MIN_WORDS, max_words: int = MAX_WORDS) -> str | None:
    """Ensures text has between 40 and 70 whole words, ending cleanly with punctuation."""
    words = text.split()
    if len(words) < min_words:
        return None
    if len(words) > max_words:
        words = words[:max_words]
    joined = " ".join(words).rstrip(",;:-")
    if joined and joined[-1] not in ".!?":
        joined += "."
    return joined


def validate_capsule_schema(capsule: dict[str, object]) -> None:
    """Validates exact 1:1 compliance with contracts/schemas/capsule.schema.json."""
    required = {
        "capsuleId",
        "title",
        "trackType",
        "language",
        "charsetMode",
        "difficultyLevel",
        "validateNewlines",
        "syntaxHint",
        "rawTextNfc",
    }
    keys = set(capsule.keys())
    if keys != required:
        raise ValueError(f"Schema mismatch: extra={keys - required}, missing={required - keys}")

    cid = str(capsule["capsuleId"])
    title = str(capsule["title"])
    raw = str(capsule["rawTextNfc"])
    if not (3 <= len(cid) <= 64):
        raise ValueError(f"Invalid capsuleId length: {cid}")
    if not (3 <= len(title) <= 120):
        raise ValueError(f"Invalid title length: {title}")
    if capsule["trackType"] != "noticias":
        raise ValueError(f"Expected trackType 'noticias', got {capsule['trackType']}")
    if capsule["language"] not in ALLOWED_LANGUAGES:
        raise ValueError(f"Invalid language: {capsule['language']}")
    if capsule["charsetMode"] not in ALLOWED_CHARSETS:
        raise ValueError(f"Invalid charsetMode: {capsule['charsetMode']}")
    diff = capsule["difficultyLevel"]
    if not isinstance(diff, int) or not (1 <= diff <= 10):
        raise ValueError(f"Invalid difficultyLevel: {diff}")
    if not isinstance(capsule["validateNewlines"], bool):
        raise ValueError("validateNewlines must be bool")
    if capsule["syntaxHint"] not in ALLOWED_SYNTAX_HINTS:
        raise ValueError(f"Invalid syntaxHint: {capsule['syntaxHint']}")
    if not raw or unicodedata.normalize("NFC", raw) != raw:
        raise ValueError("rawTextNfc must be non-empty Unicode NFC")
    if capsule["charsetMode"] == "ascii" and any(not (32 <= ord(ch) <= 126) for ch in raw):
        raise ValueError("rawTextNfc contains non-ASCII characters in ascii mode")


def curate_article(
    article: RawNewsArticle,
    charset_mode: str = "unicode",
    difficulty_level: int = 3,
) -> dict[str, object] | None:
    """Curates a single RawNewsArticle into a validated ContentCapsule dict, or None if too short."""
    clean_title = clean_news_text(article.title, charset_mode=charset_mode)[:115]
    if len(clean_title) < 3:
        clean_title = f"Noticia diaria ({article.topic})"

    combined = f"{clean_title}. {article.body}" if article.body else clean_title
    cleaned_body = clean_news_text(combined, charset_mode=charset_mode)
    trimmed = trim_to_word_range(cleaned_body)
    if trimmed is None:
        return None

    slug_topic = re.sub(r"[^a-z0-9]+", "-", article.topic.lower()).strip("-")[:16] or "general"
    digest = hashlib.sha256(f"{article.date_iso}:{clean_title}:{trimmed}".encode("utf-8")).hexdigest()[:8]
    capsule_id = f"news-{article.date_iso}-{slug_topic}-{digest}"[:64]

    capsule: dict[str, object] = {
        "capsuleId": capsule_id,
        "title": clean_title,
        "trackType": "noticias",
        "language": article.language if article.language in ALLOWED_LANGUAGES else "es",
        "charsetMode": charset_mode,
        "difficultyLevel": difficulty_level,
        "validateNewlines": False,
        "syntaxHint": "plain",
        "rawTextNfc": trimmed,
    }
    validate_capsule_schema(capsule)
    return capsule


def parse_rss_xml(
    xml_text: str,
    topic: str = "tecnologia",
    language: str = "es",
    date_iso: str = "2026-12-31",
) -> list[RawNewsArticle]:
    """Parses RSS 2.0 (<item>) or Atom (<entry>) feeds using 100% Python stdlib."""
    root = ET.fromstring(xml_text.strip())
    articles: list[RawNewsArticle] = []

    # RSS 2.0 items
    for item in root.findall(".//item"):
        title = (item.findtext("title") or "").strip()
        desc = (item.findtext("description") or "").strip()
        if title or desc:
            articles.append(
                RawNewsArticle(title=title, body=desc, topic=topic, language=language, date_iso=date_iso)
            )

    # Atom entries (namespace-agnostic)
    if not articles:
        for elem in root.iter():
            if elem.tag.endswith("entry"):
                title = ""
                body = ""
                for child in elem:
                    if child.tag.endswith("title") and child.text:
                        title = child.text.strip()
                    elif (child.tag.endswith("summary") or child.tag.endswith("content")) and child.text:
                        body = child.text.strip()
                if title or body:
                    articles.append(
                        RawNewsArticle(title=title, body=body, topic=topic, language=language, date_iso=date_iso)
                    )

    return articles
