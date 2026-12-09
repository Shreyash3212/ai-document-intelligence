variable "name" {
  type = string
}

variable "region" {
  type = string
}

variable "load_balancer_arn_suffix" {
  description = "The part of the load balancer ARN that CloudWatch uses as a dimension, like app/name/id."
  type        = string
}

variable "target_group_arn_suffix" {
  description = "The part of the target group ARN that CloudWatch uses as a dimension, like targetgroup/name/id."
  type        = string
}

variable "cluster_name" {
  type = string
}

variable "service_name" {
  type = string
}

variable "log_group_name" {
  type = string
}

variable "alarm_topic_arn" {
  description = "SNS topic that alarms notify."
  type        = string
}