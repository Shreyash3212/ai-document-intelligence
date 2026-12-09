output "arn" {
  value = aws_acm_certificate.this.arn
}

output "validation_records" {
  description = "DNS records to create at your DNS provider to prove you own the domain."
  value = [
    for option in aws_acm_certificate.this.domain_validation_options : {
      name  = option.resource_record_name
      type  = option.resource_record_type
      value = option.resource_record_value
    }
  ]
}