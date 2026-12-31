# Cloud Pub/Sub event-driven pipeline for keystroke telemetry (ADR-0004, T-38 -> T-39 BigQuery)
resource "google_pubsub_topic" "keystroke_events" {
  name                       = "keystroke-events-${var.environment}"
  message_retention_duration = "604800s" # 7 days

  labels = {
    app = "app-mecanografia"
    env = var.environment
  }
}

resource "google_pubsub_subscription" "analytics_pull" {
  name  = "keystroke-events-analytics-${var.environment}"
  topic = google_pubsub_topic.keystroke_events.id

  ack_deadline_seconds       = 60
  message_retention_duration = "604800s"
  retain_acked_messages      = false

  expiration_policy {
    ttl = "" # never expire
  }

  retry_policy {
    minimum_backoff = "10s"
    maximum_backoff = "600s"
  }
}
