variable "bundle_id" {
  description = "IPv4 Linux Lightsail bundle: micro_3_0 (1 GB), small_3_0 (2 GB), or medium_3_0 (4 GB)."
  type        = string
  default     = "micro_3_0"

  validation {
    condition     = contains(["micro_3_0", "small_3_0", "medium_3_0"], var.bundle_id)
    error_message = "Choose micro_3_0 (1 GB), small_3_0 (2 GB), or medium_3_0 (4 GB), all IPv4-capable Linux bundles."
  }
}
