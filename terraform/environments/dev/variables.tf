variable "aws_region" {
  description = "AWS region for all resources."
  type        = string
  default     = "ap-south-1"
}

variable "aws_profile" {
  description = "Local AWS CLI profile. Leave null in CI, where credentials come from the environment."
  type        = string
  default     = null
}

variable "project" {
  type    = string
  default = "docintel"
}

variable "environment" {
  type    = string
  default = "dev"
}

variable "ecr_force_delete" {
  description = "Delete ECR repositories even if they contain images (dev only)."
  type        = bool
  default     = true
}