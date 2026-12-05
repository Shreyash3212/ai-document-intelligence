variable "name" {
  description = "Repository name."
  type        = string
}

variable "force_delete" {
  description = "Allow deleting the repository even when it still contains images. Use true only in dev."
  type        = bool
  default     = false
}

variable "keep_images" {
  description = "How many of the most recent images to keep."
  type        = number
  default     = 5
}