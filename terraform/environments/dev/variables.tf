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

variable "enable_app" {
  description = "Create the load balancer and the web service. Costs money while they exist, so it is off by default. Requires enable_database."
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

variable "app_image_tag" {
  description = "Tag of the web app image in ECR. Set it in terraform.tfvars."
  type        = string
  default     = ""
}

variable "redis_image" {
  description = "Redis sidecar image."
  type        = string
  default     = "public.ecr.aws/docker/library/redis:7-alpine"
}

variable "documents_bucket_name" {
  description = "Existing S3 bucket that stores uploaded documents."
  type        = string
  default     = ""
}

variable "gemini_model" {
  description = "Gemini model name for text generation. Not a secret."
  type        = string
  default     = ""
}

variable "alb_allowed_cidrs" {
  description = "IPv4 CIDR ranges allowed to reach the load balancer, for example [\"203.0.113.7/32\"]. Must be PUBLIC addresses."
  type        = list(string)
  default     = ["0.0.0.0/0"]

  validation {
    condition = alltrue([
      for cidr in var.alb_allowed_cidrs :
      !can(regex("^(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[0-1])\\.)", cidr))
    ])
    error_message = "alb_allowed_cidrs contains a private (RFC 1918) address. Use your PUBLIC IP from https://checkip.amazonaws.com followed by /32."
  }
}

variable "app_domain" {
  description = "Fully qualified subdomain for the app, for example docintel.example.com."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$", var.app_domain))
    error_message = "app_domain must be a lowercase fully qualified domain name, for example docintel.example.com."
  }
}

variable "qa_mode" {
  description = "rag uses embeddings and retrieval, full sends the whole document to the model."
  type        = string
  default     = "rag"

  validation {
    condition     = contains(["rag", "full"], var.qa_mode)
    error_message = "qa_mode must be rag or full."
  }
}

variable "alarm_email" {
  description = "Email address that receives alarm notifications. Leave empty to create the topic without a subscription."
  type        = string
  default     = ""
}

variable "github_oidc_subjects" {
  description = "Exact GitHub OIDC subject claims allowed to assume the CI role. Fill in from the OIDC check workflow."
  type        = list(string)
  default     = []
}

variable "monthly_budget_usd" {
  description = "Monthly gross usage limit for the cost budget, in US dollars."
  type        = number
  default     = 20
}

variable "deploy_role_arn" {
  description = "If set, Terraform assumes this role to manage AWS resources."
  type        = string
  default     = null
}

variable "permissions_boundary_arn" {
  description = "ARN of the permission boundary attached to the IAM roles Terraform creates."
  type        = string
  default     = null
}