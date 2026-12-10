variable "aws_region" {
  type    = string
  default = "ap-south-1"
}

variable "aws_profile" {
  description = "Admin CLI profile used to apply this stack."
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

variable "deployer_user_name" {
  description = "The IAM user allowed to assume the deploy role."
  type        = string
  default     = "docintel-terraform"
}

variable "state_bucket_name" {
  description = "S3 bucket that holds the Terraform state files."
  type        = string
}

variable "documents_bucket_name" {
  description = "S3 bucket that stores uploaded documents."
  type        = string
}

variable "app_database_user" {
  description = "The least-privilege database user the app logs in as."
  type        = string
  default     = "docintel_app"
}