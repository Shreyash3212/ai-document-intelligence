locals {
  rds_base     = "arn:aws:rds:${local.region}:${local.account_id}"
  secrets_base = "arn:aws:secretsmanager:${local.region}:${local.account_id}:secret"
}

data "aws_iam_policy_document" "data" {
  statement {
    sid = "ReadDataServices"
    actions = [
      "rds:Describe*",
      "rds:ListTagsForResource",
      "secretsmanager:Describe*",
      "secretsmanager:List*",
      "secretsmanager:GetResourcePolicy",
      "acm:Describe*",
      "acm:List*",
      "acm:Get*",
      "kms:Describe*",
      "kms:List*",
      "kms:Get*",
    ]
    resources = ["*"]
  }

  statement {
    sid = "ManageDatabase"
    actions = [
      "rds:CreateDBInstance",
      "rds:DeleteDBInstance",
      "rds:ModifyDBInstance",
      "rds:RebootDBInstance",
      "rds:CreateDBSubnetGroup",
      "rds:DeleteDBSubnetGroup",
      "rds:ModifyDBSubnetGroup",
      "rds:AddTagsToResource",
      "rds:RemoveTagsFromResource",
    ]
    resources = [
      "${local.rds_base}:db:${local.prefix}-*",
      "${local.rds_base}:subgrp:${local.prefix}-*",
      "${local.rds_base}:og:*",
      "${local.rds_base}:pg:*",
      "${local.rds_base}:secgrp:*",
    ]
  }

  # Secret VALUES cannot be read with this role. It can only create, tag and delete.
  statement {
    sid = "ManageSecrets"
    actions = [
      "secretsmanager:CreateSecret",
      "secretsmanager:DeleteSecret",
      "secretsmanager:UpdateSecret",
      "secretsmanager:PutSecretValue",
      "secretsmanager:PutResourcePolicy",
      "secretsmanager:DeleteResourcePolicy",
      "secretsmanager:TagResource",
      "secretsmanager:UntagResource",
    ]
    resources = [
      "${local.secrets_base}:${local.prefix}/*",
      "${local.secrets_base}:rds!db-*",
    ]
  }

  # RDS encrypts the database and its managed secret by creating grants on your behalf.
  statement {
    sid       = "GrantsForAwsServices"
    actions   = ["kms:CreateGrant"]
    resources = ["*"]

    condition {
      test     = "Bool"
      variable = "kms:GrantIsForAWSResource"
      values   = ["true"]
    }

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values = [
        "rds.${local.region}.amazonaws.com",
        "secretsmanager.${local.region}.amazonaws.com",
      ]
    }
  }

  statement {
    sid = "ManageCertificates"
    actions = [
      "acm:RequestCertificate",
      "acm:DeleteCertificate",
      "acm:AddTagsToCertificate",
      "acm:RemoveTagsFromCertificate",
    ]
    resources = ["*"]
  }

  statement {
    sid       = "TerraformStateBucket"
    actions   = ["s3:ListBucket"]
    resources = [local.state_bucket_arn]
  }

  # Only this environment's state files, never the bootstrap state.
  statement {
    sid       = "TerraformStateObjects"
    actions   = ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"]
    resources = ["${local.state_bucket_arn}/${var.project}/${var.environment}/*"]
  }

  statement {
    sid       = "ListBuckets"
    actions   = ["s3:ListAllMyBuckets"]
    resources = ["*"]
  }

  # The audit-log bucket: can configure it, but cannot read or delete the logs.
  statement {
    sid = "ManageAuditBucket"
    actions = [
      "s3:CreateBucket",
      "s3:DeleteBucket",
      "s3:PutBucketPublicAccessBlock",
      "s3:PutEncryptionConfiguration",
      "s3:PutLifecycleConfiguration",
      "s3:PutBucketPolicy",
      "s3:DeleteBucketPolicy",
      "s3:PutBucketVersioning",
      "s3:PutBucketTagging",
      "s3:Get*",
      "s3:ListBucket",
    ]
    resources = ["arn:aws:s3:::${local.prefix}-cloudtrail-*"]
  }
}