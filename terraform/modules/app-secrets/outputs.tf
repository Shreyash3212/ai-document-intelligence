output "arn" {
  value = aws_secretsmanager_secret.app.arn
}

output "name" {
  value = aws_secretsmanager_secret.app.name
}