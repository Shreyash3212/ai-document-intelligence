locals {
  ecr_repository_arns = "arn:aws:ecr:${local.region}:${local.account_id}:repository/${local.prefix}-*"
  ecs_cluster_arn     = "arn:aws:ecs:${local.region}:${local.account_id}:cluster/${local.prefix}"
  ecs_service_arn     = "arn:aws:ecs:${local.region}:${local.account_id}:service/${local.prefix}/*"
  ecs_task_arn        = "arn:aws:ecs:${local.region}:${local.account_id}:task/${local.prefix}/*"
  ecs_taskdef_arn     = "arn:aws:ecs:${local.region}:${local.account_id}:task-definition/${local.prefix}-*:*"
  elb_base            = "arn:aws:elasticloadbalancing:${local.region}:${local.account_id}"
}

data "aws_iam_policy_document" "compute" {
  statement {
    sid = "ReadCompute"
    actions = [
      "ecr:Describe*",
      "ecr:Get*",
      "ecr:List*",
      "ecs:Describe*",
      "ecs:List*",
      "elasticloadbalancing:Describe*",
    ]
    resources = ["*"]
  }

  statement {
    sid = "ManageRepositories"
    actions = [
      "ecr:CreateRepository",
      "ecr:DeleteRepository",
      "ecr:PutLifecyclePolicy",
      "ecr:DeleteLifecyclePolicy",
      "ecr:PutImageTagMutability",
      "ecr:PutImageScanningConfiguration",
      "ecr:BatchDeleteImage",
      "ecr:TagResource",
      "ecr:UntagResource",
    ]
    resources = [local.ecr_repository_arns]
  }

  # Registering a task definition does not support resource-level permissions.
  statement {
    sid       = "RegisterTaskDefinitions"
    actions   = ["ecs:RegisterTaskDefinition"]
    resources = ["*"]
  }

  statement {
    sid = "ManageEcs"
    actions = [
      "ecs:CreateCluster",
      "ecs:DeleteCluster",
      "ecs:UpdateCluster",
      "ecs:UpdateClusterSettings",
      "ecs:CreateService",
      "ecs:UpdateService",
      "ecs:DeleteService",
      "ecs:DeregisterTaskDefinition",
      "ecs:RunTask",
      "ecs:StopTask",
      "ecs:TagResource",
      "ecs:UntagResource",
    ]
    resources = [
      local.ecs_cluster_arn,
      local.ecs_service_arn,
      local.ecs_task_arn,
      local.ecs_taskdef_arn,
    ]
  }

  statement {
    sid = "ManageLoadBalancing"
    actions = [
      "elasticloadbalancing:CreateLoadBalancer",
      "elasticloadbalancing:DeleteLoadBalancer",
      "elasticloadbalancing:ModifyLoadBalancerAttributes",
      "elasticloadbalancing:SetSecurityGroups",
      "elasticloadbalancing:SetSubnets",
      "elasticloadbalancing:SetIpAddressType",
      "elasticloadbalancing:CreateTargetGroup",
      "elasticloadbalancing:DeleteTargetGroup",
      "elasticloadbalancing:ModifyTargetGroup",
      "elasticloadbalancing:ModifyTargetGroupAttributes",
      "elasticloadbalancing:RegisterTargets",
      "elasticloadbalancing:DeregisterTargets",
      "elasticloadbalancing:CreateListener",
      "elasticloadbalancing:DeleteListener",
      "elasticloadbalancing:ModifyListener",
      "elasticloadbalancing:ModifyListenerAttributes",
      "elasticloadbalancing:AddTags",
      "elasticloadbalancing:RemoveTags",
    ]
    resources = [
      "${local.elb_base}:loadbalancer/app/${local.prefix}-*/*",
      "${local.elb_base}:targetgroup/${local.prefix}-*/*",
      "${local.elb_base}:listener/app/${local.prefix}-*/*/*",
    ]
  }
}