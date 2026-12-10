variable "name" {
  description = "Prefix used for resource names."
  type        = string
}

variable "allowed_subjects" {
  description = "Exact GitHub OIDC subject claims that may assume the role, for example repo:owner/repo:ref:refs/heads/main."
  type        = list(string)

  validation {
    condition     = length(var.allowed_subjects) > 0 && alltrue([for subject in var.allowed_subjects : !can(regex("\\*", subject))])
    error_message = "allowed_subjects must list at least one exact subject, with no wildcards."
  }
}

variable "repository_arns" {
  description = "ECR repository ARNs the role may push images to."
  type        = list(string)
}

variable "permissions_boundary_arn" {
  description = "Permission boundary attached to the IAM roles this module creates. Null means none."
  type        = string
  default     = null
}