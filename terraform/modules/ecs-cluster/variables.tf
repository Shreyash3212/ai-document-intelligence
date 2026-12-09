variable "name" {
  description = "Cluster name, also used as a prefix for related resources."
  type        = string
}

variable "log_retention_days" {
  description = "How long CloudWatch keeps task logs."
  type        = number
  default     = 7
}