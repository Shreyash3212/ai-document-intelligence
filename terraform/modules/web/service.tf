data "aws_caller_identity" "current" {}

data "aws_iam_policy_document" "ecs_tasks_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

# The task role: what the application code itself is allowed to do.
resource "aws_iam_role" "task" {
  name               = "${var.name}-app-task"
  assume_role_policy = data.aws_iam_policy_document.ecs_tasks_assume.json
  permissions_boundary = var.permissions_boundary_arn
}

resource "aws_iam_role_policy" "task_documents_bucket" {
  name = "${var.name}-app-documents-bucket"
  role = aws_iam_role.task.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"]
      Resource = ["arn:aws:s3:::${var.documents_bucket_name}/*"]
    }]
  })
}

# Lets the app log in to the database with a short-lived IAM token, as ONE
# specific database user on ONE specific instance.
resource "aws_iam_role_policy" "task_database_connect" {
  name = "${var.name}-app-database-connect"
  role = aws_iam_role.task.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["rds-db:connect"]
      Resource = ["arn:aws:rds-db:${var.region}:${data.aws_caller_identity.current.account_id}:dbuser:${var.db_resource_id}/${var.db_app_user}"]
    }]
  })
}

# The execution role (shared) reads only the application secret at startup.
# The database master secret is deliberately NOT readable by the app.
resource "aws_iam_role_policy" "execution_read_secrets" {
  name = "${var.name}-web-read-secrets"
  role = var.execution_role_name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = [var.app_secret_arn]
    }]
  })
}

resource "aws_ecs_task_definition" "app" {
  family                   = "${var.name}-app"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.task_cpu
  memory                   = var.task_memory
  execution_role_arn       = var.execution_role_arn
  task_role_arn            = aws_iam_role.task.arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([
    {
      name      = "app"
      image     = var.app_image
      essential = true

      portMappings = [{ containerPort = 3000, protocol = "tcp" }]

      environment = [
        { name = "APP_URL", value = "https://${var.app_domain}" },
        { name = "DB_AUTH", value = "iam" },
        { name = "DB_HOST", value = var.db_host },
        { name = "DB_PORT", value = tostring(var.db_port) },
        { name = "DB_NAME", value = var.db_name },
        { name = "DB_USER", value = var.db_app_user },
        { name = "DB_SSL_CA_FILE", value = "/app/certs/rds-ca-bundle.pem" },
        { name = "STORAGE_PROVIDER", value = "s3" },
        { name = "AWS_REGION", value = var.region },
        { name = "AWS_S3_BUCKET", value = var.documents_bucket_name },
        { name = "REDIS_URL", value = "redis://127.0.0.1:6379" },
        { name = "GEMINI_MODEL", value = var.gemini_model },
        { name = "QA_MODE", value = var.qa_mode },
      ]

      secrets = [
        { name = "BETTER_AUTH_SECRET", valueFrom = "${var.app_secret_arn}:BETTER_AUTH_SECRET::" },
        { name = "GEMINI_API_KEY", valueFrom = "${var.app_secret_arn}:GEMINI_API_KEY::" },
      ]

      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = var.log_group_name
          "awslogs-region"        = var.region
          "awslogs-stream-prefix" = "app"
        }
      }
    },
    {
      name      = "redis"
      image     = var.redis_image
      essential = false

      command = [
        "redis-server",
        "--bind", "127.0.0.1",
        "--maxmemory", "64mb",
        "--maxmemory-policy", "volatile-lru",
        "--save", "",
        "--appendonly", "no",
      ]

      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = var.log_group_name
          "awslogs-region"        = var.region
          "awslogs-stream-prefix" = "redis"
        }
      }
    },
  ])

  depends_on = [
    aws_iam_role_policy.execution_read_secrets,
    aws_iam_role_policy.task_database_connect,
  ]
}

resource "aws_ecs_service" "app" {
  name            = "${var.name}-app"
  cluster         = var.cluster_name
  task_definition = aws_ecs_task_definition.app.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  health_check_grace_period_seconds = 90
  wait_for_steady_state             = true

  network_configuration {
    subnets          = var.public_subnet_ids
    security_groups  = [var.app_security_group_id]
    assign_public_ip = true
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.app.arn
    container_name   = "app"
    container_port   = 3000
  }

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  depends_on = [aws_lb_listener.https, aws_lb_listener.http]
}