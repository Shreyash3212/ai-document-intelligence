module "network" {
  source = "../../modules/network"

  name              = "${var.project}-${var.environment}"
  region            = var.aws_region
  alb_allowed_cidrs = var.alb_allowed_cidrs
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
  source                   = "../../modules/ecs-cluster"
  permissions_boundary_arn = var.permissions_boundary_arn
  name                     = "${var.project}-${var.environment}"
}

# Free: an empty secret. Its values are set with the AWS CLI.
module "app_secrets" {
  source = "../../modules/app-secrets"

  name                 = "${var.project}-${var.environment}"
  recovery_window_days = 0
}

# Free: the HTTPS certificate. Validated once through a DNS record added at your DNS provider.
module "certificate" {
  source = "../../modules/certificate"

  domain_name = var.app_domain
}

# Stops a plan that asks for the app without a database.
resource "terraform_data" "guard" {
  lifecycle {
    precondition {
      condition     = !var.enable_app || var.enable_database
      error_message = "enable_app requires enable_database to be true as well."
    }
  }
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

# Paid resources: load balancer and web service. Only exist when enable_app is true.
module "web" {
  count                    = var.enable_app ? 1 : 0
  source                   = "../../modules/web"
  permissions_boundary_arn = var.permissions_boundary_arn
  name                     = "${var.project}-${var.environment}"
  region                   = var.aws_region

  vpc_id                = module.network.vpc_id
  public_subnet_ids     = module.network.public_subnet_ids
  alb_security_group_id = module.network.alb_security_group_id
  app_security_group_id = module.network.app_security_group_id

  cluster_name        = module.ecs_cluster.cluster_name
  log_group_name      = module.ecs_cluster.log_group_name
  execution_role_arn  = module.ecs_cluster.execution_role_arn
  execution_role_name = module.ecs_cluster.execution_role_name

  app_image   = "${module.ecr_app.repository_url}:${var.app_image_tag}"
  redis_image = var.redis_image

  db_host       = module.database[0].endpoint
  db_port       = module.database[0].port
  db_name       = module.database[0].db_name
  db_secret_arn = module.database[0].secret_arn

  db_resource_id        = module.database[0].resource_id
  app_secret_arn        = module.app_secrets.arn
  documents_bucket_name = var.documents_bucket_name
  gemini_model          = var.gemini_model

  app_domain = var.app_domain
  qa_mode    = var.qa_mode

  depends_on = [terraform_data.guard]
}


# Free, always on: the topic that alarms notify, and an optional email subscription.
module "alerts" {
  source = "../../modules/alerts"

  name  = "${var.project}-${var.environment}"
  email = var.alarm_email
}

# Alarms, log metric filters and a dashboard. They exist only while the app layer exists.
module "observability" {
  count  = var.enable_app ? 1 : 0
  source = "../../modules/observability"

  name   = "${var.project}-${var.environment}"
  region = var.aws_region

  load_balancer_arn_suffix = module.web[0].alb_arn_suffix
  target_group_arn_suffix  = module.web[0].target_group_arn_suffix
  cluster_name             = module.ecs_cluster.cluster_name
  service_name             = module.web[0].service_name
  log_group_name           = module.ecs_cluster.log_group_name
  alarm_topic_arn          = module.alerts.topic_arn
}

# Free: lets GitHub Actions push images to ECR with short-lived credentials. No stored keys.
# Only created once github_oidc_subjects is filled in.
module "github_oidc" {
  count                    = length(var.github_oidc_subjects) > 0 ? 1 : 0
  source                   = "../../modules/github-oidc"
  permissions_boundary_arn = var.permissions_boundary_arn
  name                     = "${var.project}-${var.environment}"
  allowed_subjects         = var.github_oidc_subjects
  repository_arns          = [module.ecr_app.repository_arn, module.ecr_migrate.repository_arn]
}

# Free-ish, always on: a record of every API call in the account (one trail of management events).
module "audit_trail" {
  source = "../../modules/audit-trail"

  name   = "${var.project}-${var.environment}"
  region = var.aws_region
}

# Free: monthly gross-usage budget with email alerts. Needs an email address.
module "budget" {
  count  = var.alarm_email != "" ? 1 : 0
  source = "../../modules/budget"

  name              = "${var.project}-${var.environment}"
  monthly_limit_usd = var.monthly_budget_usd
  emails            = [var.alarm_email]
}