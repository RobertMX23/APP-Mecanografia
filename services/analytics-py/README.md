# `services/analytics-py` — Analítica OLAP & `weak_key_profiles` (Fase 2 · `T-39`)

Servicio hexagonal ligero en **Python 3.13** (`ADR-0003`, `ADR-0004`, `NFR-08`) que consume eventos de telemetría `keystroke_events` (0 PII) desde **Cloud Pub/Sub** (o `pubsub-emulator:8085` en Docker), persiste el stream OLAP (`LocalJsonlOlapSink` / `BigQueryRestOlapSink`) y actualiza incrementalmente `weak_key_profiles` en PostgreSQL 16 / Cloud SQL.

## Ejecución local (`.venv\` aislado)
```powershell
$env:PYTHONPATH="services/analytics-py/src"
.\.venv\Scripts\pytest.exe services/analytics-py/tests -v
```
