"""
Batch IKI Anti-Fraud Auditor for services/analytics-py (T-44 / ADR-0005 / NFR-07).

Runs statistical biometric cadence checks over OLAP telemetry envelopes
(keystroke_events.jsonl locally or BigQuery export in GCP Cloud Run Jobs)
with 0 PII exposure (NFR-08).
"""

from __future__ import annotations

from collections import Counter
from dataclasses import asdict, dataclass
import json
import math
from pathlib import Path
from typing import Iterable

from analytics_py.domain import KeystrokeEvent, TelemetryEnvelope

MIN_EVENTS_FOR_AUDIT = 10
MIN_HUMAN_AVG_IKI_MS = 25.0
MIN_HUMAN_STDDEV_MS = 8.0
MIN_HUMAN_CV = 0.06  # coefficient of variation (stddev / mean)
MAX_IDENTICAL_INTERVAL_RATIO = 0.70  # > 70% identical rounded IKI -> macro/script
MAX_PAUSE_MS = 2000.0


@dataclass(frozen=True)
class IkiAuditReport:
    session_id: str
    sample_count: int
    avg_iki_ms: float
    stddev_iki_ms: float
    cv: float
    identical_ratio: float
    accuracy_pct: float
    integrity_score: float
    verdict: str  # PASS | FLAGGED_MACRO | FLAGGED_SUPERHUMAN | FLAGGED_INSUFFICIENT
    reasons: list[str]

    def to_dict(self) -> dict[str, object]:
        return asdict(self)


def audit_keystroke_events(session_id: str, events: list[KeystrokeEvent]) -> IkiAuditReport:
    """Evaluates a single session's keystroke batch for macro/bot anomalies."""
    if len(events) < MIN_EVENTS_FOR_AUDIT:
        return IkiAuditReport(
            session_id=session_id,
            sample_count=len(events),
            avg_iki_ms=0.0,
            stddev_iki_ms=0.0,
            cv=0.0,
            identical_ratio=0.0,
            accuracy_pct=0.0,
            integrity_score=0.0,
            verdict="FLAGGED_INSUFFICIENT",
            reasons=["fewer_than_10_keystrokes"],
        )

    correct = sum(1 for e in events if e.is_correct)
    accuracy_pct = round((correct / len(events)) * 100.0, 2)

    ikis: list[float] = []
    non_monotonic = False
    for idx, ev in enumerate(events):
        if idx > 0 and ev.timestamp_ms < events[idx - 1].timestamp_ms:
            non_monotonic = True
        if idx > 0 and 0.0 < ev.iki_ms <= MAX_PAUSE_MS:
            ikis.append(ev.iki_ms)

    if not ikis:
        return IkiAuditReport(
            session_id=session_id,
            sample_count=len(events),
            avg_iki_ms=0.0,
            stddev_iki_ms=0.0,
            cv=0.0,
            identical_ratio=1.0,
            accuracy_pct=accuracy_pct,
            integrity_score=0.1,
            verdict="FLAGGED_SUPERHUMAN",
            reasons=["zero_positive_iki_intervals"],
        )

    mean_iki = sum(ikis) / len(ikis)
    variance = sum((x - mean_iki) ** 2 for x in ikis) / len(ikis)
    stddev_iki = math.sqrt(variance)
    cv = stddev_iki / mean_iki if mean_iki > 0 else 0.0

    rounded_buckets = Counter(round(x, 1) for x in ikis)
    most_common_count = rounded_buckets.most_common(1)[0][1]
    identical_ratio = most_common_count / len(ikis)

    reasons: list[str] = []
    score = 1.0
    verdict = "PASS"

    if non_monotonic:
        reasons.append("non_monotonic_timestamps")
        score -= 0.35
        verdict = "FLAGGED_MACRO"
    if mean_iki < MIN_HUMAN_AVG_IKI_MS:
        reasons.append("superhuman_avg_iki_ms")
        score -= 0.50
        verdict = "FLAGGED_SUPERHUMAN"
    if stddev_iki < MIN_HUMAN_STDDEV_MS or cv < MIN_HUMAN_CV:
        reasons.append("low_cadence_variance_macro")
        score -= 0.45
        if verdict == "PASS":
            verdict = "FLAGGED_MACRO"
    if identical_ratio > MAX_IDENTICAL_INTERVAL_RATIO:
        reasons.append("high_identical_iki_ratio")
        score -= 0.35
        if verdict == "PASS":
            verdict = "FLAGGED_MACRO"

    score = round(max(0.0, min(1.0, score)), 4)
    return IkiAuditReport(
        session_id=session_id,
        sample_count=len(events),
        avg_iki_ms=round(mean_iki, 2),
        stddev_iki_ms=round(stddev_iki, 2),
        cv=round(cv, 4),
        identical_ratio=round(identical_ratio, 4),
        accuracy_pct=accuracy_pct,
        integrity_score=score,
        verdict=verdict,
        reasons=reasons,
    )


def audit_olap_lines(lines: Iterable[str]) -> list[IkiAuditReport]:
    """Audits NDJSON lines (as written by LocalJsonlOlapSink) grouped by session_id."""
    by_session: dict[str, list[KeystrokeEvent]] = {}
    for raw in lines:
        line = raw.strip()
        if not line:
            continue
        row = json.loads(line)
        sid = str(row.get("session_id", "")).strip()
        if not sid:
            continue
        # Support both flat OLAP rows and full TelemetryEnvelope JSON objects
        if isinstance(row.get("events"), list):
            for ev in row["events"]:
                by_session.setdefault(sid, []).append(_parse_event(ev))
        else:
            by_session.setdefault(sid, []).append(_parse_event(row))

    return [audit_keystroke_events(sid, evs) for sid, evs in by_session.items()]


def audit_olap_file(path: str | Path) -> list[IkiAuditReport]:
    p = Path(path)
    if not p.exists():
        return []
    with p.open("r", encoding="utf-8") as fh:
        return audit_olap_lines(fh)


def audit_envelope(envelope: TelemetryEnvelope) -> IkiAuditReport:
    return audit_keystroke_events(envelope.session_id, envelope.events)


def _parse_event(raw: dict[str, object]) -> KeystrokeEvent:
    return KeystrokeEvent(
        seq_idx=int(raw.get("seq_idx", 0) or 0),
        timestamp_ms=float(raw.get("timestamp_ms", 0.0) or 0.0),
        iki_ms=float(raw.get("iki_ms", 0.0) or 0.0),
        physical_code=str(raw.get("physical_code", "")),
        expected_char=str(raw.get("expected_char", "")),
        actual_char=str(raw.get("actual_char", "")),
        is_correct=bool(raw.get("is_correct", True)),
        is_dead_key_composed=bool(raw.get("is_dead_key_composed", False)),
        caret_index=int(raw.get("caret_index", 0) or 0),
        is_correction=bool(raw.get("is_correction", False)),
    )
