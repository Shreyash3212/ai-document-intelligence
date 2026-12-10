data "aws_iam_policy_document" "deploy_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${local.account_id}:user/${var.deployer_user_name}"]
    }
  }
}

resource "aws_iam_role" "deploy" {
  name                 = local.deploy_role_name
  description          = "Least-privilege role that runs Terraform for the ${local.prefix} stack."
  assume_role_policy   = data.aws_iam_policy_document.deploy_trust.json
  max_session_duration = 3600
}

locals {
  deploy_policies = {
    network       = data.aws_iam_policy_document.network.json
    compute       = data.aws_iam_policy_document.compute.json
    data          = data.aws_iam_policy_document.data.json
    observability = data.aws_iam_policy_document.observability.json
    iam           = data.aws_iam_policy_document.iam.json
  }
}

resource "aws_iam_policy" "deploy" {
  for_each = local.deploy_policies

  name   = "${local.deploy_role_name}-${each.key}"
  policy = each.value
}

resource "aws_iam_role_policy_attachment" "deploy" {
  for_each = aws_iam_policy.deploy

  role       = aws_iam_role.deploy.name
  policy_arn = each.value.arn
}