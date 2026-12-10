output "deploy_role_arn" {
  value = aws_iam_role.deploy.arn
}

output "boundary_policy_arn" {
  value = aws_iam_policy.boundary.arn
}