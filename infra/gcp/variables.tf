variable "project_id" {
  description = "GCP project ID for APP-Mecanografia"
  type        = string
}

variable "region" {
  description = "Primary GCP region (lowest latency for target users)"
  type        = string
  default     = "us-central1"
}

variable "environment" {
  description = "Deployment environment (dev, staging, prod)"
  type        = string
  default     = "dev"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be one of: dev, staging, prod."
  }
}

variable "api_image" {
  description = "Container image URI for services/api-go on Artifact Registry"
  type        = string
  default     = "us-central1-docker.pkg.dev/app-mecanografia/core/api-go:latest"
}

variable "billing_account" {
  description = "Optional GCP Billing Account ID for budget alerts (NFR-09)"
  type        = string
  default     = ""
}

variable "monthly_budget_usd" {
  description = "Monthly budget cap in USD for MVP budget alerts (NFR-09)"
  type        = number
  default     = 50
}
