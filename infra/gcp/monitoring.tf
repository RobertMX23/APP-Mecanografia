# @adr ADR-0003, ADR-0006
# @nfr NFR-02, NFR-03 (P95 < 300ms), NFR-04 (99.5% MVP availability), NFR-10 (5xx > 1% rollback)

resource "google_monitoring_alert_policy" "api_5xx_canary" {
  display_name = "APP-Mecanografia (${var.environment}) — API 5xx > 1% (NFR-10)"
  combiner     = "OR"
  enabled      = true

  conditions {
    display_name = "Cloud Run 5xx rate exceeds 1% for 5 minutes"
    condition_threshold {
      filter          = "resource.type = \"cloud_run_revision\" AND resource.labels.service_name = \"${google_cloud_run_v2_service.api_go.name}\" AND metric.type = \"run.googleapis.com/request_count\" AND metric.labels.response_code_class = \"5xx\""
      duration        = "300s"
      comparison      = "COMPARISON_GT"
      threshold_value = 0.01

      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_RATE"
      }
    }
  }
}

resource "google_monitoring_alert_policy" "api_latency_p95" {
  display_name = "APP-Mecanografia (${var.environment}) — API P95 Latency > 300ms (NFR-03)"
  combiner     = "OR"
  enabled      = true

  conditions {
    display_name = "Cloud Run P95 latency > 300ms for 5 minutes"
    condition_threshold {
      filter          = "resource.type = \"cloud_run_revision\" AND resource.labels.service_name = \"${google_cloud_run_v2_service.api_go.name}\" AND metric.type = \"run.googleapis.com/request_latencies\""
      duration        = "300s"
      comparison      = "COMPARISON_GT"
      threshold_value = 300

      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_PERCENTILE_95"
      }
    }
  }
}

resource "google_monitoring_dashboard" "mvp_slos" {
  dashboard_json = jsonencode({
    displayName = "APP-Mecanografia (${var.environment}) — MVP SLOs (NFR-02..NFR-10)"
    gridLayout = {
      columns = 2
      widgets = [
        {
          title = "Cloud Run Request Latency P95 (NFR-03 < 300ms)"
          xyChart = {
            dataSets = [
              {
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"${google_cloud_run_v2_service.api_go.name}\" AND metric.type=\"run.googleapis.com/request_latencies\""
                    aggregation = {
                      alignmentPeriod  = "60s"
                      perSeriesAligner = "ALIGN_PERCENTILE_95"
                    }
                  }
                }
              }
            ]
          }
        },
        {
          title = "Cloud Run Request Count by Response Class (NFR-04 / NFR-10)"
          xyChart = {
            dataSets = [
              {
                timeSeriesQuery = {
                  timeSeriesFilter = {
                    filter = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"${google_cloud_run_v2_service.api_go.name}\" AND metric.type=\"run.googleapis.com/request_count\""
                    aggregation = {
                      alignmentPeriod  = "60s"
                      perSeriesAligner = "ALIGN_RATE"
                    }
                  }
                }
              }
            ]
          }
        }
      ]
    }
  })
}
