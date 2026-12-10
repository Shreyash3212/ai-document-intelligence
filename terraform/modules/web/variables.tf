variable "name" {
  type = string
}

variable "region" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "public_subnet_ids" {
  type = list(string)
}

variable "alb_security_group_id" {
  type = string
}

variable "app_security_group_id" {
  type = string
}

variable "cluster_name" {
  type = string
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

variable "app_image" {
  description = "Full image reference for the web app, including a tag."
  type        = string

  validation {
    condition     = !endswith(var.app_image, ":")
    error_message = "The image has no tag. Set app_image_tag in terraform.tfvars."
  }
}

variable "redis_image" {
  description = "Redis image for the sidecar. The ECR Public mirror avoids Docker Hub pull limits."
  type        = string
  default     = "public.ecr.aws/docker/library/redis:7-alpine"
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

variable "db_secret_arn" {
  description = "RDS-managed secret holding the database username and password."
  type        = string
}

variable "app_secret_arn" {
  description = "Secret holding BETTER_AUTH_SECRET and GEMINI_API_KEY."
  type        = string
}

variable "documents_bucket_name" {
  description = "S3 bucket for uploaded documents."
  type        = string
}

variable "gemini_model" {
  type = string
}

variable "task_cpu" {
  type    = string
  default = "512"
}

variable "task_memory" {
  type    = string
  default = "1024"
}

variable "app_domain" {
  description = "Fully qualified domain name the app is served from."
  type        = string
}

variable "qa_mode" {
  description = "rag uses embeddings and retrieval, full sends the whole document to the model."
  type        = string
  default     = "rag"
}

variable "db_resource_id" {
  description = "DbiResourceId of the database instance, used to scope IAM database login."
  type        = string
}

variable "db_app_user" {
  description = "The least-privilege database user the app logs in as."
  type        = string
  default     = "docintel_app"
}

variable "permissions_boundary_arn" {
  description = "Permission boundary attached to the IAM roles this module creates. Null means none."
  type        = string
  default     = null
}