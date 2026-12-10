# The audit trail lives in the bootstrap stack. The identity Terraform runs as for
# daily deployments must not be able to weaken the record of its own actions.
locals {
  audit_bucket = "${local.prefix}-cloudtrail-${local.account_id}"
  audit_trail  = "${local.prefix}-audit"
}

module "audit_trail" {
  source = "../modules/audit-trail"

  name   = local.prefix
  region = var.aws_region
}

# One-time adoption of the resources that already exist. Nothing is recreated.
# Delete these import blocks after the first successful apply.
import {
  to = module.audit_trail.aws_s3_bucket.logs
  id = local.audit_bucket
}

import {
  to = module.audit_trail.aws_s3_bucket_public_access_block.logs
  id = local.audit_bucket
}

import {
  to = module.audit_trail.aws_s3_bucket_server_side_encryption_configuration.logs
  id = local.audit_bucket
}

import {
  to = module.audit_trail.aws_s3_bucket_lifecycle_configuration.logs
  id = local.audit_bucket
}

import {
  to = module.audit_trail.aws_s3_bucket_policy.logs
  id = local.audit_bucket
}

import {
  to = module.audit_trail.aws_cloudtrail.audit
  id = "arn:aws:cloudtrail:${var.aws_region}:${local.account_id}:trail/${local.audit_trail}"
}