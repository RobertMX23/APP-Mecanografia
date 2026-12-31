"""
Domain models for services/analytics-py (Contract-First).

@adr ADR-0003, ADR-0004
@contract contracts/sql/001_init.sql (weak_key_profiles)
@nfr NFR-08 (0 PII in telemetry envelopes and logs)
"""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class KeystrokeEvent:
    seq_idx: int
    timestamp_ms: float
    iki_ms: float
    physical_code: str
    expected_char: str
    actual_char: str
    is_correct: bool
    is_dead_key_composed: bool = False
    caret_index: int = 0
    is_correction: bool = False


@dataclass(frozen=True)
class TelemetryEnvelope:
    schema_version: str
    session_id: str
    event_count: int
    publish_time: str
    events: list[KeystrokeEvent] = field(default_factory=list)


@dataclass(frozen=True)
class BigramMetric:
    bigram_key: str
    avg_iki_ms: float
    error_rate: float
    sample_count: int
