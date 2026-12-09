output "alb_dns_name" {
  value = aws_lb.this.dns_name
}

output "app_url" {
  value = "https://${var.app_domain}"
}

output "service_name" {
  value = aws_ecs_service.app.name
}

output "target_group_arn" {
  value = aws_lb_target_group.app.arn
}