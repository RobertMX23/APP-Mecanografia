# Cloud SQL PostgreSQL 16 (contracts/sql/001_init.sql — ADR-0004)
resource "google_sql_database_instance" "main" {
  name                = "app-mecanografia-sql-${var.environment}"
  database_version    = "POSTGRES_16"
  region              = var.region
  deletion_protection = var.environment == "prod"

  settings {
    tier              = var.environment == "prod" ? "db-custom-1-3840" : "db-f1-micro"
    availability_type = var.environment == "prod" ? "REGIONAL" : "ZONAL"

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = var.environment == "prod"
    }
  }
}

resource "google_sql_database" "app_db" {
  name     = "app_mecanografia"
  instance = google_sql_database_instance.main.name
}
