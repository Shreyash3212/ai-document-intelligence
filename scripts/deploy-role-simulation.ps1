<#
  Read-only. Asks the IAM policy simulator what the deploy role may and may not do.
  Run:  powershell -ExecutionPolicy Bypass -File scripts\deploy-role-simulation.ps1
#>
param(
  [string]$Profile = "docintel-tf",
  [string]$Region = "ap-south-1",
  [string]$RoleName = "docintel-terraform-deploy",
  [string]$Prefix = "docintel-dev",
  [string]$StateBucket = $env:DOCINTEL_STATE_BUCKET
)

if (-not $StateBucket) {
  Write-Host "Set -StateBucket or the DOCINTEL_STATE_BUCKET environment variable."
  exit 1
}

$account = (& aws sts get-caller-identity --query Account --output text --profile $Profile)
$roleArn = "arn:aws:iam::${account}:role/$RoleName"
$boundaryArn = "arn:aws:iam::${account}:policy/$Prefix-boundary"
$projectRole = "arn:aws:iam::${account}:role/$Prefix-example"
$regionContext = "ContextKeyName=aws:RequestedRegion,ContextKeyValues=$Region,ContextKeyType=string"

$script:failed = 0
$script:passed = 0

function Check([string]$label, [string]$action, [string]$resource, [string]$expect, [string[]]$context = @()) {
  $cliArgs = @("iam", "simulate-principal-policy", "--policy-source-arn", $roleArn,
    "--action-names", $action, "--resource-arns", $resource,
    "--query", "EvaluationResults[0].EvalDecision", "--output", "text", "--profile", $Profile)
  foreach ($entry in $context) { $cliArgs += @("--context-entries", $entry) }

  $decision = (& aws @cliArgs 2>$null)
  if ($LASTEXITCODE -ne 0 -or -not $decision) {
    Write-Host "[ERROR] $label  (the simulator call failed)"
    $script:failed++
    return
  }

  $isAllowed = ($decision -eq "allowed")
  $good = (($expect -eq "allowed") -eq $isAllowed)
  if ($good) { $script:passed++; Write-Host "[PASS] $label  ->  $decision" }
  else { $script:failed++; Write-Host "[FAIL] $label  ->  $decision (expected $expect)" }
}

Write-Host "Simulating $roleArn"
Write-Host ""
Write-Host "== Should be ALLOWED =="
Check "create a VPC in the project region" "ec2:CreateVpc" "*" "allowed" @($regionContext)
Check "create the ECS service" "ecs:CreateService" "arn:aws:ecs:${Region}:${account}:service/$Prefix/$Prefix-app" "allowed"
Check "create the project database" "rds:CreateDBInstance" "arn:aws:rds:${Region}:${account}:db:$Prefix-db" "allowed"
Check "create a project role WITH the boundary" "iam:CreateRole" $projectRole "allowed" @("ContextKeyName=iam:PermissionsBoundary,ContextKeyValues=$boundaryArn,ContextKeyType=string")
Check "attach the ECS execution policy" "iam:AttachRolePolicy" $projectRole "allowed" @("ContextKeyName=iam:PolicyARN,ContextKeyValues=arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy,ContextKeyType=string")
Check "write this environment's state" "s3:PutObject" "arn:aws:s3:::$StateBucket/docintel/dev/terraform.tfstate" "allowed"

Write-Host ""
Check "create the load balancer" "elasticloadbalancing:CreateLoadBalancer" "arn:aws:elasticloadbalancing:${Region}:${account}:loadbalancer/app/$Prefix-alb/abc123" "allowed"
Check "create the target group" "elasticloadbalancing:CreateTargetGroup" "arn:aws:elasticloadbalancing:${Region}:${account}:targetgroup/$Prefix-app/abc123" "allowed"
Check "create a listener" "elasticloadbalancing:CreateListener" "arn:aws:elasticloadbalancing:${Region}:${account}:loadbalancer/app/$Prefix-alb/abc123" "allowed"
Check "register a task definition" "ecs:RegisterTaskDefinition" "*" "allowed"
Check "create the database subnet group" "rds:CreateDBSubnetGroup" "arn:aws:rds:${Region}:${account}:subgrp:$Prefix-db" "allowed"
Check "create a secret" "secretsmanager:CreateSecret" "arn:aws:secretsmanager:${Region}:${account}:secret:$Prefix/app-AbCdEf" "allowed"
Check "create an alarm" "cloudwatch:PutMetricAlarm" "arn:aws:cloudwatch:${Region}:${account}:alarm:$Prefix-target-5xx" "allowed"
Check "create the dashboard" "cloudwatch:PutDashboard" "arn:aws:cloudwatch::${account}:dashboard/$Prefix" "allowed"
Check "create the log metric filter" "logs:PutMetricFilter" "arn:aws:logs:${Region}:${account}:log-group:/ecs/${Prefix}:*" "allowed"
Check "put an inline policy on a project role" "iam:PutRolePolicy" $projectRole "allowed"
Check "pass a project role to ECS tasks" "iam:PassRole" $projectRole "allowed" @("ContextKeyName=iam:PassedToService,ContextKeyValues=ecs-tasks.amazonaws.com,ContextKeyType=string")
Check "deregister a task definition" "ecs:DeregisterTaskDefinition" "*" "allowed"
Write-Host "== Should be DENIED =="
Check "launch an EC2 instance" "ec2:RunInstances" "*" "denied" @($regionContext)
Check "create a Lambda function" "lambda:CreateFunction" "*" "denied"
Check "create someone else's database" "rds:CreateDBInstance" "arn:aws:rds:${Region}:${account}:db:other-database" "denied"
Check "create a project role WITHOUT the boundary" "iam:CreateRole" $projectRole "denied"
Check "attach AdministratorAccess to a project role" "iam:AttachRolePolicy" $projectRole "denied" @("ContextKeyName=iam:PolicyARN,ContextKeyValues=arn:aws:iam::aws:policy/AdministratorAccess,ContextKeyType=string")
Check "remove a permission boundary" "iam:DeleteRolePermissionsBoundary" $projectRole "denied"
Check "edit the deploy role's own permissions" "iam:PutRolePolicy" $roleArn "denied"
Check "create an IAM user" "iam:CreateUser" "arn:aws:iam::${account}:user/intruder" "denied"
Check "stop the audit trail" "cloudtrail:StopLogging" "arn:aws:cloudtrail:${Region}:${account}:trail/$Prefix-audit" "denied"
Check "change the audit bucket policy" "s3:PutBucketPolicy" "arn:aws:s3:::${Prefix}-cloudtrail-${account}" "denied"
Check "delete an audit log file" "s3:DeleteObject" "arn:aws:s3:::${Prefix}-cloudtrail-${account}/AWSLogs/x/y.json.gz" "denied"
Check "reconfigure the audit trail" "cloudtrail:UpdateTrail" "arn:aws:cloudtrail:${Region}:${account}:trail/$Prefix-audit" "denied"
Check "pass a project role to Lambda" "iam:PassRole" $projectRole "denied" @("ContextKeyName=iam:PassedToService,ContextKeyValues=lambda.amazonaws.com,ContextKeyType=string")
Check "read a secret value" "secretsmanager:GetSecretValue" "arn:aws:secretsmanager:${Region}:${account}:secret:$Prefix/app-AbCdEf" "denied"
Check "write the bootstrap state" "s3:PutObject" "arn:aws:s3:::$StateBucket/docintel/bootstrap/terraform.tfstate" "denied"

Write-Host ""
Write-Host ("{0} passed, {1} failed" -f $script:passed, $script:failed)
if ($script:failed -gt 0) { exit 1 }