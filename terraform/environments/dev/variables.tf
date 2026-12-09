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

variable "enable_database" {
  description = "Create the RDS instance and the migrator task. Costs money while they exist, so it is off by default."
  type        = bool
  default     = false
}

variable "db_instance_class" {
  description = "RDS instance class. db.t3.micro and db.t4g.micro are eligible on the Free plan."
  type        = string
  default     = "db.t4g.micro"
}

variable "migrate_image_tag" {
  description = "Tag of the migrator image in ECR. Set it in terraform.tfvars."
  type        = string
  default     = ""
}