output "api_go_url" {
  description = "Public Cloud Run URL for services/api-go"
  value       = google_cloud_run_v2_service.api_go.uri
}

output "web_assets_bucket" {
  description = "Cloud Storage bucket hosting apps/web SPA and cached capsules"
  value       = google_storage_bucket.web_assets.name
}

output "cloud_sql_connection_name" {
  description = "Cloud SQL PostgreSQL instance connection name"
  value       = google_sql_database_instance.main.connection_name
}
