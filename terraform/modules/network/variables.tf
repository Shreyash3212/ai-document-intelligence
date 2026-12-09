variable "name" {
  description = "Prefix used for resource names."
  type        = string
}

variable "region" {
  description = "AWS region, used for the S3 gateway endpoint service name."
  type        = string
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC."
  type        = string
  default     = "10.20.0.0/16"
}

variable "alb_allowed_cidrs" {
  description = "IPv4 CIDR ranges allowed to reach the load balancer."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}