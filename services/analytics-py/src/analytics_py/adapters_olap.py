"""
OLAP Sink adapters for OlapSinkPort (Local JSONL in Docker / BigQuery REST in GCP).

@adr ADR-0003, ADR-0004
@contract docs/arquitectura/inventario-variables-contratos.md (BQ_DATASET_TELEMETRY)
@nfr NFR-08 (0 PII persisted in OLAP keystroke_events)
"""

from __future__ import annotations

from dataclasses import asdict
import json
from pathlib import Path
import urllib.request

from analytics_py.domain import TelemetryEnvelope


class LocalJsonlOlapSink:
    """Appends 0-PII TelemetryEnvelope records to a local NDJSON file (BigQuery equivalent)."""

    def __init__(self, path: str | Path) -> None:
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def write_envelope(self, envelope: TelemetryEnvelope) -> None:
        line = json.dumps(asdict(envelope), ensure_ascii=False)
        with self.path.open("a", encoding="utf-8") as fh:
            fh.write(line + "\n")


class BigQueryRestOlapSink:
    """Streams keystroke_events rows to BigQuery REST v2 insertAll (zero heavy SDKs)."""

    def __init__(
        self,
        project_id: str,
        dataset_id: str,
        table_id: str = "keystroke_events",
        timeout_sec: float = 5.0,
    ) -> None:
        self.url = (
            f"https://bigquery.googleapis.com/bigquery/v2/projects/{project_id}"
            f"/datasets/{dataset_id}/tables/{table_id}/insertAll"
        )
        self.timeout_sec = timeout_sec

    def _gcp_metadata_token(self) -> str:
        req = urllib.request.Request(
            "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
            headers={"Metadata-Flavor": "Google"},
            method="GET",
        )
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return str(data.get("access_token", ""))

    def write_envelope(self, envelope: TelemetryEnvelope) -> None:
        rows = [
            {
                "insertId": f"{envelope.session_id}-{ev.seq_idx}",
                "json": {
                    "session_id": envelope.session_id,
                    "seq_idx": ev.seq_idx,
                    "timestamp_ms": ev.timestamp_ms,
                    "iki_ms": ev.iki_ms,
                    "physical_code": ev.physical_code,
                    "expected_char": ev.expected_char,
                    "actual_char": ev.actual_char,
                    "is_correct": ev.is_correct,
                    "is_dead_key_composed": ev.is_dead_key_composed,
                    "caret_index": ev.caret_index,
                },
            }
            for ev in envelope.events
        ]
        if not rows:
            return
        body = json.dumps({"rows": rows}).encode("utf-8")
        token = self._gcp_metadata_token()
        req = urllib.request.Request(
            self.url,
            data=body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {token}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
            resp.read()
