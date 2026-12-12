# The audit trail lives in the bootstrap stack. The identity Terraform runs as for
# daily deployments must not be able to weaken the record of its own actions.
module "audit_trail" {
  source = "../modules/audit-trail"

  name   = local.prefix
  region = var.aws_region
}