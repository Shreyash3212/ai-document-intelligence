variable "name" {
  type = string
}

variable "monthly_limit_usd" {
  description = "Monthly gross usage limit in US dollars."
  type        = number

  validation {
    condition     = var.monthly_limit_usd > 0
    error_message = "monthly_limit_usd must be greater than zero."
  }
}

variable "emails" {
  description = "Addresses that receive budget alerts."
  type        = list(string)
}