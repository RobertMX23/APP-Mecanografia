"""
Cloud Pub/Sub REST v1 consumer adapter (100% Python stdlib, emulator + GCP prod).

@adr ADR-0003, ADR-0004
@contract docs/arquitectura/inventario-variables-contratos.md (PUBSUB_EMULATOR_HOST)
"""

from __future__ import annotations

import base64
import json
import urllib.error
import urllib.request

from analytics_py.domain import KeystrokeEvent, TelemetryEnvelope


class PubSubRestConsumer:
    """Pulls and acknowledges KeystrokeTelemetryEnvelope messages via Pub/Sub REST v1."""

    def __init__(
        self,
        project_id: str,
        subscription: str,
        emulator_host: str = "",
        timeout_sec: float = 5.0,
    ) -> None:
        self.project_id = project_id or "app-mecanografia-local"
        self.subscription = subscription or "keystroke-events-analytics-sub"
        self.timeout_sec = timeout_sec

        host = emulator_host.strip()
        if host:
            if host.startswith("http://") or host.startswith("https://"):
                self.base_url = host.rstrip("/")
            else:
                self.base_url = f"http://{host.rstrip('/')}"
            self.is_emulator = True
        else:
            self.base_url = "https://pubsub.googleapis.com"
            self.is_emulator = False

        self.sub_base = (
            f"{self.base_url}/v1/projects/{self.project_id}/subscriptions/{self.subscription}"
        )

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if not self.is_emulator:
            token = self._gcp_metadata_token()
            if token:
                headers["Authorization"] = f"Bearer {token}"
        return headers

    def _gcp_metadata_token(self) -> str:
        req = urllib.request.Request(
            "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
            headers={"Metadata-Flavor": "Google"},
            method="GET",
        )
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return str(data.get("access_token", ""))

    def pull(self, max_messages: int = 20) -> list[tuple[str, TelemetryEnvelope]]:
        body = json.dumps(
            {"maxMessages": max_messages, "returnImmediately": True}
        ).encode("utf-8")
        req = urllib.request.Request(
            f"{self.sub_base}:pull",
            data=body,
            headers=self._headers(),
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return []
            raise

        out: list[tuple[str, TelemetryEnvelope]] = []
        for item in payload.get("receivedMessages", []):
            ack_id = item.get("ackId", "")
            raw_b64 = item.get("message", {}).get("data", "")
            if not ack_id or not raw_b64:
                continue
            decoded = json.loads(base64.b64decode(raw_b64).decode("utf-8"))
            events = [
                KeystrokeEvent(
                    seq_idx=int(ev.get("seq_idx", idx)),
                    timestamp_ms=float(ev.get("timestamp_ms", 0.0)),
                    iki_ms=float(ev.get("iki_ms", 0.0)),
                    physical_code=str(ev.get("physical_code", "")),
                    expected_char=str(ev.get("expected_char", "")),
                    actual_char=str(ev.get("actual_char", "")),
                    is_correct=bool(ev.get("is_correct", False)),
                    is_dead_key_composed=bool(ev.get("is_dead_key_composed", False)),
                    caret_index=int(ev.get("caret_index", 0)),
                    is_correction=bool(ev.get("is_correction", False)),
                )
                for idx, ev in enumerate(decoded.get("events", []))
            ]
            out.append(
                (
                    ack_id,
                    TelemetryEnvelope(
                        schema_version=str(decoded.get("schema_version", "1.0.0")),
                        session_id=str(decoded.get("session_id", "")),
                        event_count=int(decoded.get("event_count", len(events))),
                        publish_time=str(decoded.get("publish_time", "")),
                        events=events,
                    ),
                )
            )
        return out

    def acknowledge(self, ack_ids: list[str]) -> None:
        if not ack_ids:
            return
        body = json.dumps({"ackIds": ack_ids}).encode("utf-8")
        req = urllib.request.Request(
            f"{self.sub_base}:acknowledge",
            data=body,
            headers=self._headers(),
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
            resp.read()
