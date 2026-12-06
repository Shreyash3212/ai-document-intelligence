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