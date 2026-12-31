# Cloud Storage + Cloud CDN for SPA (apps/web) and cached offline capsules (ADR-0002, NFR-02)
resource "google_storage_bucket" "web_assets" {
  name                        = "${var.project_id}-web-assets-${var.environment}"
  location                    = var.region
  uniform_bucket_level_access = true
  force_destroy               = var.environment != "prod"

  website {
    main_page_suffix = "index.html"
    not_found_page   = "index.html"
  }
}

resource "google_compute_backend_bucket" "web_cdn" {
  name        = "app-mecanografia-cdn-${var.environment}"
  bucket_name = google_storage_bucket.web_assets.name
  enable_cdn  = true

  cdn_policy {
    cache_mode  = "CACHE_ALL_STATIC"
    default_ttl = 3600
    max_ttl     = 86400
  }
}
