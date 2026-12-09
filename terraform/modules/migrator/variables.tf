variable "name" {
  description = "Prefix used for resource names."
  type        = string
}

variable "region" {
  type = string
}

variable "cluster_name" {
  type = string
}

variable "image" {
  description = "Full image reference, including a tag."
  type        = string

  validation {
    condition     = !endswith(var.image, ":")
    error_message = "The image has no tag. Set migrate_image_tag in terraform.tfvars."
  }
}

variable "log_group_name" {
  type = string
}

variable "execution_role_arn" {
  type = string
}

variable "execution_role_name" {
  type = string
}

variable "db_secret_arn" {
  description = "ARN of the RDS-managed secret that holds the master username and password."
  type        = string
}

variable "db_host" {
  type = string
}

variable "db_port" {
  type = number
}

variable "db_name" {
  type = string
}

variable "subnet_ids" {
  description = "Public subnets, so the task can reach ECR, Secrets Manager and CloudWatch."
  type        = list(string)
}

variable "security_group_id" {
  description = "Security group allowed to reach the database."
  type        = string
}