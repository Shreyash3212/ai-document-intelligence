locals {
  metric_namespace = "Docintel/App"
}

# Counts messages that mean something went wrong inside the app.
# Expected user errors (a corrupt upload, a refused file type) are NOT counted.
resource "aws_cloudwatch_log_metric_filter" "application_errors" {
  name           = "${var.name}-application-errors"
  log_group_name = var.log_group_name
  pattern        = "?\"Unexpected\" ?\"Document upload failed\" ?\"Postgres pool error\" ?\"Readiness: database check failed\" ?\"Redis unavailable\" ?\"Could not record\""

  metric_transformation {
    name      = "ApplicationErrors"
    namespace = local.metric_namespace
    value     = "1"
  }
}

# Counts failed AI requests. Shown on the dashboard, no alarm.
resource "aws_cloudwatch_log_metric_filter" "ai_request_failures" {
  name           = "${var.name}-ai-request-failures"
  log_group_name = var.log_group_name
  pattern        = "?\"Gemini request failed\" ?\"AI request failed\""

  metric_transformation {
    name      = "AiRequestFailures"
    namespace = local.metric_namespace
    value     = "1"
  }
}