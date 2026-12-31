# @adr ADR-0003, ADR-0006
# @nfr NFR-09 (GCP scale-to-zero cost control)

terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
