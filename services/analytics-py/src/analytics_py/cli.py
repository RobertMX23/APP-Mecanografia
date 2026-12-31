"""
Dual-mode entrypoint for services/analytics-py:
- Batch mode (`--once`): ideal for GCP Cloud Run Jobs & CI tests.
- Worker mode (`--poll-interval 5`): live local Docker consumer for pubsub-emulator:8085.

@adr ADR-0003, ADR-0004
@nfr NFR-08 (0 PII in structured JSON logs)
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import os
import signal
import sys
import time

from analytics_py.adapters_olap import BigQueryRestOlapSink, LocalJsonlOlapSink
from analytics_py.adapters_postgres import PostgresWeakKeyRepository
from analytics_py.adapters_pubsub import PubSubRestConsumer
from analytics_py.bigram_analyzer import compute_bigram_metrics
from analytics_py.ports import OlapSinkPort, TelemetryConsumerPort, WeakKeyRepositoryPort


def log_json(severity: str, event: str, **fields: object) -> None:
    payload = {
        "severity": severity,
        "event": event,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        **fields,
    }
    print(json.dumps(payload, ensure_ascii=False), flush=True)


def process_batch(
    consumer: TelemetryConsumerPort,
    repo: WeakKeyRepositoryPort,
    olap_sink: OlapSinkPort | None = None,
    max_messages: int = 20,
) -> dict[str, int]:
    """Pulls one batch of Pub/Sub messages, updates weak_key_profiles, writes OLAP and acks."""
    messages = consumer.pull(max_messages=max_messages)
    if not messages:
        return {"pulled": 0, "processed": 0, "upserted_bigrams": 0}

    ack_ids: list[str] = []
    processed = 0
    upserted_bigrams = 0

    for ack_id, envelope in messages:
        if olap_sink is not None:
            olap_sink.write_envelope(envelope)

        metrics = compute_bigram_metrics(envelope.events)
        user_id = repo.resolve_user_id(envelope.session_id)
        if user_id and metrics:
            upserted_bigrams += repo.upsert_weak_keys(user_id, metrics)
            processed += 1
            log_json(
                "INFO",
                "weak_keys_updated",
                session_id=envelope.session_id,
                bigrams=len(metrics),
            )
        else:
            log_json(
                "INFO",
                "telemetry_skipped_no_user_or_bigrams",
                session_id=envelope.session_id,
                bigrams=len(metrics),
            )
        ack_ids.append(ack_id)

    consumer.acknowledge(ack_ids)
    return {
        "pulled": len(messages),
        "processed": processed,
        "upserted_bigrams": upserted_bigrams,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="APP-Mecanografia Analytics Worker / Cloud Run Job")
    parser.add_argument("--once", action="store_true", help="Run one batch and exit (Cloud Run Job mode)")
    parser.add_argument(
        "--poll-interval",
        type=float,
        default=5.0,
        help="Polling interval in seconds when running in worker mode",
    )
    args = parser.parse_args(argv)

    project_id = os.getenv("GCP_PROJECT_ID", "app-mecanografia-local")
    subscription = os.getenv("PUBSUB_SUBSCRIPTION_ANALYTICS", "keystroke-events-analytics-sub")
    emulator_host = os.getenv("PUBSUB_EMULATOR_HOST", "")
    dsn = os.getenv(
        "CLOUD_SQL_DSN",
        "postgresql://app_user:app_dev_password@postgres:5432/app_mecanografia",
    )
    bq_dataset = os.getenv("BQ_DATASET_TELEMETRY", "")
    local_olap_path = os.getenv("LOCAL_OLAP_JSONL_PATH", "/tmp/olap/keystroke_events.jsonl")

    consumer = PubSubRestConsumer(
        project_id=project_id,
        subscription=subscription,
        emulator_host=emulator_host,
    )
    repo = PostgresWeakKeyRepository(dsn=dsn)
    olap_sink: OlapSinkPort = (
        BigQueryRestOlapSink(project_id=project_id, dataset_id=bq_dataset)
        if bq_dataset and not emulator_host
        else LocalJsonlOlapSink(local_olap_path)
    )

    log_json(
        "INFO",
        "analytics_py_started",
        mode="once" if args.once else "worker",
        subscription=subscription,
        emulator=bool(emulator_host),
    )

    if args.once:
        stats = process_batch(consumer, repo, olap_sink=olap_sink)
        log_json("INFO", "analytics_py_batch_done", **stats)
        return 0

    running = True

    def _stop(_signum: int, _frame: object) -> None:
        nonlocal running
        running = False

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)

    while running:
        try:
            stats = process_batch(consumer, repo, olap_sink=olap_sink)
            if stats["pulled"] > 0:
                log_json("INFO", "analytics_py_batch_done", **stats)
        except Exception as exc:  # noqa: BLE001
            log_json("WARNING", "analytics_py_poll_error", error=str(exc))
        time.sleep(max(0.5, args.poll_interval))

    log_json("INFO", "analytics_py_stopped")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
