module "network" {
  source = "../../modules/network"

  name   = "${var.project}-${var.environment}"
  region = var.aws_region
}