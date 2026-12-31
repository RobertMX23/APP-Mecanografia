"""
PostgreSQL 16 / Cloud SQL adapter for WeakKeyRepositoryPort.

@adr ADR-0004
@contract contracts/sql/001_init.sql (typing_sessions, weak_key_profiles)
"""

from __future__ import annotations

import hashlib
import re

import psycopg

from analytics_py.domain import BigramMetric

UUID_RE = re.compile(
    r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"
)

SQL_UPSERT_WEAK_KEY = """
INSERT INTO weak_key_profiles (user_id, bigram_key, avg_iki_ms, error_rate, updated_at)
VALUES (%s, %s, %s, %s, NOW())
ON CONFLICT (user_id, bigram_key) DO UPDATE SET
    avg_iki_ms = ROUND((weak_key_profiles.avg_iki_ms * (1.0 - %s) + EXCLUDED.avg_iki_ms * %s)::numeric, 2)::real,
    error_rate = ROUND((weak_key_profiles.error_rate * (1.0 - %s) + EXCLUDED.error_rate * %s)::numeric, 4)::real,
    updated_at = NOW();
"""


def to_deterministic_uuid(raw: str) -> str:
    """Matches services/api-go/internal/repo/postgres.go toDeterministicUUID 1:1."""
    trimmed = raw.strip()
    if UUID_RE.match(trimmed):
        return trimmed.lower()
    digest = bytearray(hashlib.sha256(f"app-mecanografia:{trimmed}".encode("utf-8")).digest())
    digest[6] = (digest[6] & 0x0F) | 0x50
    digest[8] = (digest[8] & 0x3F) | 0x80
    hx = digest.hex()
    return f"{hx[0:8]}-{hx[8:12]}-{hx[12:16]}-{hx[16:20]}-{hx[20:32]}"


class PostgresWeakKeyRepository:
    """Resolves session_id -> user_id and incrementally upserts weak_key_profiles."""

    def __init__(self, dsn: str) -> None:
        self.dsn = dsn

    def resolve_user_id(self, session_id: str) -> str | None:
        if not session_id:
            return None
        sess_uuid = to_deterministic_uuid(session_id)
        with psycopg.connect(self.dsn) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT user_id::text FROM typing_sessions WHERE session_id = %s;",
                    (sess_uuid,),
                )
                row = cur.fetchone()
                return str(row[0]) if row and row[0] else None

    def upsert_weak_keys(
        self,
        user_id: str,
        metrics: list[BigramMetric],
        ema_alpha: float = 0.35,
    ) -> int:
        if not user_id or not metrics:
            return 0
        with psycopg.connect(self.dsn) as conn:
            with conn.cursor() as cur:
                for m in metrics:
                    cur.execute(
                        SQL_UPSERT_WEAK_KEY,
                        (
                            user_id,
                            m.bigram_key,
                            m.avg_iki_ms,
                            m.error_rate,
                            ema_alpha,
                            ema_alpha,
                            ema_alpha,
                            ema_alpha,
                        ),
                    )
            conn.commit()
        return len(metrics)
