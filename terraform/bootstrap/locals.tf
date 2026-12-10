data "aws_caller_identity" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  region     = var.aws_region
  prefix     = "${var.project}-${var.environment}"

  project_role_arns = "arn:aws:iam::${local.account_id}:role/${local.prefix}-*"
  deploy_role_name  = "${var.project}-terraform-deploy"
  deploy_role_arn   = "arn:aws:iam::${local.account_id}:role/${local.deploy_role_name}"
  deploy_policy_arn = "arn:aws:iam::${local.account_id}:policy/${var.project}-terraform-*"

  state_bucket_arn = "arn:aws:s3:::${var.state_bucket_name}"
}