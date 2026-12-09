variable "name" {
  description = "Prefix used for the secret name."
  type        = string
}

variable "recovery_window_days" {
  description = "Days a deleted secret can be recovered. Use 0 in dev so destroy and recreate work cleanly."
  type        = number
  default     = 30
}