variable "name" {
  description = "Prefix used for the topic name."
  type        = string
}

variable "email" {
  description = "Email address that receives alarm notifications. Leave empty to create the topic without a subscription."
  type        = string
  default     = ""
}