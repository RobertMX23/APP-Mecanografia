"""
Pure domain bigram analyzer for weak_key_profiles (0 external I/O).

Algorithm (approved via /grill-me for T-39):
- Consecutive expected-char bigrams formatted as "<prev>-><curr>" (<= 16 chars, fits VARCHAR(16)).
- Spaces normalized to "␣", newlines to "↵", tabs to "⇥".
- Pause/outlier filter: ignores transitions with iki_ms <= 0 or iki_ms > 2000.0 ms.
- Computes average IKI latency and real error_rate per bigram, ranked by weakness score.

@adr ADR-0003, ADR-0004
@contract contracts/sql/001_init.sql (weak_key_profiles)
"""

from __future__ import annotations

from collections import defaultdict
import unicodedata

from analytics_py.domain import BigramMetric, KeystrokeEvent

MAX_VALID_IKI_MS = 2000.0
MAX_BIGRAM_LEN = 16


def normalize_char_label(ch: str) -> str:
    if not ch:
        return ""
    if ch == " ":
        return "␣"
    if ch == "\n":
        return "↵"
    if ch == "\t":
        return "⇥"
    nfc = unicodedata.normalize("NFC", ch)
    return nfc[:6]


def format_bigram_key(prev_char: str, curr_char: str) -> str:
    left = normalize_char_label(prev_char)
    right = normalize_char_label(curr_char)
    if not left or not right:
        return ""
    key = f"{left}->{right}"
    return key[:MAX_BIGRAM_LEN]


def compute_bigram_metrics(
    events: list[KeystrokeEvent],
    max_valid_iki_ms: float = MAX_VALID_IKI_MS,
) -> list[BigramMetric]:
    """Computes filtered bigram latency and error rate from ordered keystroke events."""
    if len(events) < 2:
        return []

    ordered = sorted(events, key=lambda e: e.seq_idx)
    buckets: dict[str, dict[str, float]] = defaultdict(
        lambda: {"iki_sum": 0.0, "iki_count": 0.0, "total": 0.0, "errors": 0.0}
    )

    for prev, curr in zip(ordered, ordered[1:]):
        if curr.is_correction:
            continue
        bkey = format_bigram_key(prev.expected_char, curr.expected_char)
        if not bkey:
            continue

        st = buckets[bkey]
        st["total"] += 1.0
        if not curr.is_correct:
            st["errors"] += 1.0
        if 0.0 < curr.iki_ms <= max_valid_iki_ms:
            st["iki_sum"] += curr.iki_ms
            st["iki_count"] += 1.0

    results: list[BigramMetric] = []
    for bkey, st in buckets.items():
        if st["iki_count"] <= 0.0:
            # Skip bigrams where every single transition was a pause/outlier
            continue
        avg_iki = round(st["iki_sum"] / st["iki_count"], 2)
        err_rate = round(st["errors"] / st["total"], 4) if st["total"] > 0 else 0.0
        results.append(
            BigramMetric(
                bigram_key=bkey,
                avg_iki_ms=avg_iki,
                error_rate=err_rate,
                sample_count=int(st["total"]),
            )
        )

    # Rank weakest bigrams first (errors weigh heavily + slow IKI)
    results.sort(key=lambda m: (m.error_rate * 1000.0 + m.avg_iki_ms), reverse=True)
    return results
