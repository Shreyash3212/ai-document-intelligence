output "task_definition_family" {
  value = aws_ecs_task_definition.this.family
}

output "run_command" {
  description = "Ready-made command to start the migrator. Append --profile for your CLI profile."
  value = format(
    "aws ecs run-task --cluster %s --launch-type FARGATE --task-definition %s --network-configuration \"awsvpcConfiguration={subnets=[%s],securityGroups=[%s],assignPublicIp=ENABLED}\" --region %s",
    var.cluster_name,
    aws_ecs_task_definition.this.family,
    join(",", var.subnet_ids),
    var.security_group_id,
    var.region,
  )
}