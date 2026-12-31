"""Tests for batch IKI anti-fraud auditor (T-44 / ADR-0005 / NFR-07)."""

from __future__ import annotations

import io
import json
import sys

from analytics_py.cli import main
from analytics_py.domain import KeystrokeEvent
from analytics_py.iki_auditor import audit_keystroke_events, audit_olap_lines


def _build_human_events(count: int = 20) -> list[KeystrokeEvent]:
    pattern = [135.0, 190.0, 118.0, 225.0, 148.0, 202.0, 129.0, 240.0, 162.0, 112.0]
    ts = 1000.0
    out: list[KeystrokeEvent] = []
    for i in range(count):
        iki = 0.0 if i == 0 else pattern[i % len(pattern)]
        ts += iki
        out.append(
            KeystrokeEvent(
                seq_idx=i,
                timestamp_ms=ts,
                iki_ms=iki,
                physical_code="KeyA",
                expected_char="a",
                actual_char="a",
                is_correct=True,
                caret_index=i,
            )
        )
    return out


def test_audit_passes_natural_human_cadence() -> None:
    report = audit_keystroke_events("sess-human-01", _build_human_events(20))
    assert report.verdict == "PASS"
    assert report.integrity_score >= 0.85
    assert report.accuracy_pct == 100.0
    assert report.reasons == []


def test_audit_flags_fixed_interval_macro_bot() -> None:
    ts = 1000.0
    events: list[KeystrokeEvent] = []
    for i in range(20):
        iki = 0.0 if i == 0 else 100.0
        ts += iki
        events.append(
            KeystrokeEvent(
                seq_idx=i,
                timestamp_ms=ts,
                iki_ms=iki,
                physical_code="KeyA",
                expected_char="a",
                actual_char="a",
                is_correct=True,
                caret_index=i,
            )
        )
    report = audit_keystroke_events("sess-macro-01", events)
    assert report.verdict == "FLAGGED_MACRO"
    assert report.integrity_score < 0.85
    assert "low_cadence_variance_macro" in report.reasons


def test_audit_flags_superhuman_bot_and_cli_stdin_pipe(monkeypatch, capsys) -> None:
    ts = 1000.0
    bot_events = []
    for i in range(15):
        iki = 0.0 if i == 0 else 5.0 + (i % 3)
        ts += iki
        bot_events.append(
            {
                "seq_idx": i,
                "timestamp_ms": ts,
                "iki_ms": iki,
                "physical_code": "KeyJ",
                "expected_char": "j",
                "actual_char": "j",
                "is_correct": True,
            }
        )

    ndjson = json.dumps({"session_id": "sess-bot-01", "events": bot_events}) + "\n"
    reports = audit_olap_lines(ndjson.splitlines())
    assert len(reports) == 1
    assert reports[0].verdict == "FLAGGED_SUPERHUMAN"

    monkeypatch.setattr(sys, "stdin", io.StringIO(ndjson))
    exit_code = main(["--audit-stdin"])
    assert exit_code == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["total_sessions"] == 1
    assert payload["flagged"] == 1
    assert payload["reports"][0]["verdict"] == "FLAGGED_SUPERHUMAN"
