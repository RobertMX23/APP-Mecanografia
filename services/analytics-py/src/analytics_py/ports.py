"""
Hexagonal Ports for services/analytics-py.

@adr ADR-0001, ADR-0003, ADR-0004
@contract contracts/sql/001_init.sql (weak_key_profiles)
"""

from __future__ import annotations

from typing import Protocol

from analytics_py.domain import BigramMetric, TelemetryEnvelope


class TelemetryConsumerPort(Protocol):
    """Pulls and acknowledges telemetry envelopes from Cloud Pub/Sub (or local emulator)."""

    def pull(self, max_messages: int = 20) -> list[tuple[str, TelemetryEnvelope]]: ...

    def acknowledge(self, ack_ids: list[str]) -> None: ...


class WeakKeyRepositoryPort(Protocol):
    """Resolves session_id -> user_id and upserts weak_key_profiles in PostgreSQL."""

    def resolve_user_id(self, session_id: str) -> str | None: ...

    def upsert_weak_keys(
        self,
        user_id: str,
        metrics: list[BigramMetric],
        ema_alpha: float = 0.35,
    ) -> int: ...


class OlapSinkPort(Protocol):
    """Persists raw 0-PII telemetry envelopes to OLAP (Local JSONL in Docker / BigQuery REST in GCP)."""

    def write_envelope(self, envelope: TelemetryEnvelope) -> None: ...


class NewsPublisherPort(Protocol):
    """Publishes curated daily news capsules (capsule.schema.json) to local disk or Cloud Storage/CDN."""

    def publish_capsule(self, capsule: dict[str, object]) -> str: ...
