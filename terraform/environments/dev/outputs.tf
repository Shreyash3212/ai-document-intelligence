output "vpc_id" {
  value = module.network.vpc_id
}

output "public_subnet_ids" {
  value = module.network.public_subnet_ids
}

output "private_subnet_ids" {
  value = module.network.private_subnet_ids
}

output "alb_security_group_id" {
  value = module.network.alb_security_group_id
}

output "app_security_group_id" {
  value = module.network.app_security_group_id
}

output "database_security_group_id" {
  value = module.network.database_security_group_id
}

output "ecr_app_repository_url" {
  value = module.ecr_app.repository_url
}

output "ecr_app_repository_name" {
  value = module.ecr_app.repository_name
}

output "ecr_migrate_repository_url" {
  value = module.ecr_migrate.repository_url
}

output "ecr_migrate_repository_name" {
  value = module.ecr_migrate.repository_name
}

output "ecs_cluster_name" {
  value = module.ecs_cluster.cluster_name
}

output "log_group_name" {
  value = module.ecs_cluster.log_group_name
}

output "app_secret_name" {
  value = module.app_secrets.name
}

output "db_identifier" {
  value = one(module.database[*].identifier)
}

output "db_endpoint" {
  value = one(module.database[*].endpoint)
}

output "db_port" {
  value = one(module.database[*].port)
}

output "db_name" {
  value = one(module.database[*].db_name)
}

output "db_username" {
  value = one(module.database[*].username)
}

output "db_secret_arn" {
  value = one(module.database[*].secret_arn)
}

output "migrate_run_command" {
  value = one(module.migrator[*].run_command)
}

output "app_url" {
  value = one(module.web[*].app_url)
}

output "ecs_service_name" {
  value = one(module.web[*].service_name)
}

output "target_group_arn" {
  value = one(module.web[*].target_group_arn)
}

output "certificate_arn" {
  value = module.certificate.arn
}

output "certificate_validation_records" {
  value = module.certificate.validation_records
}

output "alb_dns_name" {
  value = one(module.web[*].alb_dns_name)
}

output "alerts_topic_arn" {
  value = module.alerts.topic_arn
}

output "github_ci_role_arn" {
  value = one(module.github_oidc[*].role_arn)
}

output "audit_trail_bucket" {
  value = module.audit_trail.bucket_name
}

output "audit_trail_name" {
  value = module.audit_trail.trail_name
}