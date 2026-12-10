output "deploy_role_arn" {
  value = aws_iam_role.deploy.arn
}

output "boundary_policy_arn" {
  value = aws_iam_policy.boundary.arn
}

output "audit_trail_bucket" {
  value = module.audit_trail.bucket_name
}

output "audit_trail_name" {
  value = module.audit_trail.trail_name
}