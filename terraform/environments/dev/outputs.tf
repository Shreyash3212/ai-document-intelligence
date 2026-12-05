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