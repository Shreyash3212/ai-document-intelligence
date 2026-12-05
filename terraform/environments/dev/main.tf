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