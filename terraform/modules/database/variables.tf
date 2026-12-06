variable "name" {
  description = "Prefix used for resource names."
  type        = string
}

variable "subnet_ids" {
  description = "Private subnet IDs for the DB subnet group (at least two availability zones)."
  type        = list(string)
}

variable "security_group_id" {
  description = "Security group that controls access to the database."
  type        = string
}

variable "instance_class" {
  description = "DB instance class."
  type        = string
  default     = "db.t4g.micro"
}

variable "engine_version" {
  description = "PostgreSQL major version. AWS picks the current default minor version. pgvector 0.8.0 needs 16.5 or newer."
  type        = string
  default     = "16"
}

variable "allocated_storage" {
  description = "Storage in GiB."
  type        = number
  default     = 20
}

variable "db_name" {
  description = "Name of the initial database."
  type        = string
  default     = "docintel"
}

variable "username" {
  description = "Master user name."
  type        = string
  default     = "docintel_admin"
}

variable "backup_retention_days" {
  description = "Days to keep automated backups."
  type        = number
  default     = 1
}

variable "deletion_protection" {
  description = "Block deletion of the instance. Turn off only in dev."
  type        = bool
  default     = true
}

variable "skip_final_snapshot" {
  description = "Skip the final snapshot when the instance is deleted. True only in dev."
  type        = bool
  default     = false
}