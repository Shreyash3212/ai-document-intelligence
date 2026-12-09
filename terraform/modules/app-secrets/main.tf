# Only the empty secret lives in Terraform. The values are set with the AWS CLI,
# so they never appear in code or in the state file.
resource "aws_secretsmanager_secret" "app" {
  name                    = "${var.name}/app"
  description             = "Runtime secrets for the web app (BETTER_AUTH_SECRET, GEMINI_API_KEY)."
  recovery_window_in_days = var.recovery_window_days
}