variable "name" {
  description = "Prefix for the trail and bucket names."
  type        = string
}

variable "region" {
  description = "Region the trail is created in (its home region)."
  type        = string
}

variable "retention_days" {
  description = "How long log files are kept in the bucket."
  type        = number
  default     = 90
}

variable "force_destroy" {
  description = "Allow deleting the bucket even if it holds logs. Keep false so audit logs cannot vanish with a stray destroy."
  type        = bool
  default     = false
}