"""
Unit & contract tests for services/analytics-py (T-39).
"""

from __future__ import annotations

from analytics_py.adapters_postgres import to_deterministic_uuid
from analytics_py.bigram_analyzer import compute_bigram_metrics, format_bigram_key
from analytics_py.cli import process_batch
from analytics_py.domain import BigramMetric, KeystrokeEvent, TelemetryEnvelope


def test_bigram_analyzer_filters_pauses_and_ranks_weakest_first() -> None:
    events = [
        KeystrokeEvent(0, 100.0, 0.0, "KeyJ", "j", "j", True),
        KeystrokeEvent(1, 220.0, 120.0, "KeyF", "f", "f", True),
        # Outlier pause (3500 ms) on f->k should be ignored from avg_iki_ms
        KeystrokeEvent(2, 3720.0, 3500.0, "KeyK", "k", "k", True),
        # Slow + error on k->ñ
        KeystrokeEvent(3, 4170.0, 450.0, "Semicolon", "ñ", "l", False),
        # Normal space transition ñ->␣
        KeystrokeEvent(4, 4350.0, 180.0, "Space", " ", " ", True),
    ]

    metrics = compute_bigram_metrics(events)
    keys = [m.bigram_key for m in metrics]

    assert "f->k" not in keys, "pause-only bigram (> 2000 ms) must be excluded"
    assert keys[0] == "k->ñ", f"expected weakest bigram 'k->ñ' first, got {keys}"
    assert metrics[0].avg_iki_ms == 450.0
    assert metrics[0].error_rate == 1.0
    assert "ñ->␣" in keys
    assert all(len(m.bigram_key) <= 16 for m in metrics)


def test_format_bigram_key_handles_unicode_nfc_and_max_length() -> None:
    assert format_bigram_key(" ", "\n") == "␣->↵"
    assert len(format_bigram_key("abcdefghij", "klmnopqrst")) <= 16


def test_process_batch_wires_consumer_repo_olap_and_acknowledges() -> None:
    envelope = TelemetryEnvelope(
        schema_version="1.0.0",
        session_id="sess-test-t39",
        event_count=3,
        publish_time="2026-12-31T17:00:00Z",
        events=[
            KeystrokeEvent(0, 100.0, 0.0, "KeyA", "a", "a", True),
            KeystrokeEvent(1, 250.0, 150.0, "KeyS", "s", "s", True),
            KeystrokeEvent(2, 550.0, 300.0, "KeyD", "d", "x", False),
        ],
    )

    class FakeConsumer:
        def __init__(self) -> None:
            self.acked: list[str] = []

        def pull(self, max_messages: int = 20) -> list[tuple[str, TelemetryEnvelope]]:
            return [("ack-001", envelope)]

        def acknowledge(self, ack_ids: list[str]) -> None:
            self.acked.extend(ack_ids)

    class FakeRepo:
        def __init__(self) -> None:
            self.saved: list[tuple[str, list[BigramMetric]]] = []

        def resolve_user_id(self, session_id: str) -> str | None:
            return "user-uuid-001" if session_id == "sess-test-t39" else None

        def upsert_weak_keys(
            self, user_id: str, metrics: list[BigramMetric], ema_alpha: float = 0.35
        ) -> int:
            self.saved.append((user_id, metrics))
            return len(metrics)

    class FakeOlapSink:
        def __init__(self) -> None:
            self.written: list[TelemetryEnvelope] = []

        def write_envelope(self, env: TelemetryEnvelope) -> None:
            self.written.append(env)

    consumer = FakeConsumer()
    repo = FakeRepo()
    sink = FakeOlapSink()

    stats = process_batch(consumer, repo, olap_sink=sink)

    assert stats == {"pulled": 1, "processed": 1, "upserted_bigrams": 2}
    assert consumer.acked == ["ack-001"]
    assert len(repo.saved) == 1
    assert repo.saved[0][0] == "user-uuid-001"
    assert repo.saved[0][1][0].bigram_key == "s->d"
    assert len(sink.written) == 1 and sink.written[0].session_id == "sess-test-t39"


def test_deterministic_uuid_preserves_valid_uuids_and_hashes_strings() -> None:
    valid = "550e8400-e29b-41d4-a716-446655440000"
    assert to_deterministic_uuid(valid) == valid
    u1 = to_deterministic_uuid("sess-custom-01")
    u2 = to_deterministic_uuid("sess-custom-01")
    assert u1 == u2 and len(u1) == 36
