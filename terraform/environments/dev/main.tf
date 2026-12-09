module "network" {
  source = "../../modules/network"

  name   = "${var.project}-${var.environment}"
  region = var.aws_region
}

module "ecr_app" {
  source = "../../modules/ecr"

  name         = "${var.project}-${var.environment}-app"
  force_delete = var.ecr_force_delete
}

module "ecr_migrate" {
  source = "../../modules/ecr"

  name         = "${var.project}-${var.environment}-migrate"
  force_delete = var.ecr_force_delete
}

# Free: a cluster, a log group and an IAM role.
module "ecs_cluster" {
  source = "../../modules/ecs-cluster"

  name = "${var.project}-${var.environment}"
}

# Paid resource: only exists when enable_database is true.
module "database" {
  count  = var.enable_database ? 1 : 0
  source = "../../modules/database"

  name              = "${var.project}-${var.environment}"
  subnet_ids        = module.network.private_subnet_ids
  security_group_id = module.network.database_security_group_id

  instance_class      = var.db_instance_class
  deletion_protection = false
  skip_final_snapshot = true
}

# One-off migration task. Exists only while the database exists.
module "migrator" {
  count  = var.enable_database ? 1 : 0
  source = "../../modules/migrator"

  name                = "${var.project}-${var.environment}"
  region              = var.aws_region
  cluster_name        = module.ecs_cluster.cluster_name
  image               = "${module.ecr_migrate.repository_url}:${var.migrate_image_tag}"
  log_group_name      = module.ecs_cluster.log_group_name
  execution_role_arn  = module.ecs_cluster.execution_role_arn
  execution_role_name = module.ecs_cluster.execution_role_name

  db_secret_arn = module.database[0].secret_arn
  db_host       = module.database[0].endpoint
  db_port       = module.database[0].port
  db_name       = module.database[0].db_name

  subnet_ids        = module.network.public_subnet_ids
  security_group_id = module.network.app_security_group_id
}