<#
  Read-only. Checks that the deploy role's policies allow every WRITE action in terraform-usage.txt.
  Run:  powershell -ExecutionPolicy Bypass -File scripts\policy-coverage.ps1
#>
param(
  [string]$Profile = "docintel-tf",
  [string]$RoleName = "docintel-terraform-deploy",
  [string]$UsageFile = "terraform-usage.txt"
)

function AwsJson([string[]]$CliArgs) {
  $out = & aws @CliArgs --profile $Profile --output json 2>$null
  if ($LASTEXITCODE -ne 0) { return $null }
  return (($out -join "`n") | ConvertFrom-Json)
}

$attached = AwsJson @("iam", "list-attached-role-policies", "--role-name", $RoleName)
if (-not $attached) {
  Write-Host "Role $RoleName not found. Apply terraform/bootstrap first."
  exit 1
}

$allowed = New-Object System.Collections.Generic.List[string]
foreach ($policy in $attached.AttachedPolicies) {
  $meta = AwsJson @("iam", "get-policy", "--policy-arn", $policy.PolicyArn)
  $doc = AwsJson @("iam", "get-policy-version", "--policy-arn", $policy.PolicyArn, "--version-id", $meta.Policy.DefaultVersionId)
  foreach ($statement in @($doc.PolicyVersion.Document.Statement)) {
    if ($statement.Effect -ne "Allow") { continue }
    foreach ($action in @($statement.Action)) { $allowed.Add($action) }
  }
}
Write-Host ("{0} allowed action patterns across {1} policies" -f $allowed.Count, @($attached.AttachedPolicies).Count)

# CloudTrail event names that differ from the IAM action name.
$renames = @{
  "s3:PutBucketEncryption"    = "s3:PutEncryptionConfiguration"
  "s3:PutBucketLifecycle"     = "s3:PutLifecycleConfiguration"
  "budgets:CreateBudget"      = "budgets:ModifyBudget"
  "budgets:CreateNotification" = "budgets:ModifyBudget"
  "budgets:CreateSubscriber"  = "budgets:ModifyBudget"
}

# Done by a person or by CI, deliberately NOT given to the deploy role.
$expectedManual = @(
  "ecr:InitiateLayerUpload", "ecr:UploadLayerPart", "ecr:CompleteLayerUpload", "ecr:PutImage",
  "iam:UpdateAccessKey", "s3:PutAccountPublicAccessBlock", "logs:CreateLogStream"
)

$covered = 0
$manual = @()
$missing = @()
$inWrites = $false

foreach ($line in (Get-Content $UsageFile)) {
  if ($line -like "# WRITE*") { $inWrites = $true; continue }
  if ($line -like "# READ*") { break }
  if (-not $inWrites -or -not $line.Trim()) { continue }

  $action = ($line -split "\s+")[0]
  if ($renames.ContainsKey($action)) { $action = $renames[$action] }

  $ok = $false
  foreach ($pattern in $allowed) {
    if ($action -like $pattern) { $ok = $true; break }
  }

  if ($ok) { $covered++ }
  elseif ($expectedManual -contains $action) { $manual += $action }
  else { $missing += $action }
}

# Read-only calls are checked by the real terraform plan; here only check each service has a read rule.
$readServices = @()
$inReads = $false
foreach ($line in (Get-Content $UsageFile)) {
  if ($line -like "# READ*") { $inReads = $true; continue }
  if ($inReads -and $line.Trim()) { $readServices += ($line -split ":")[0] }
}
$noRead = @()
foreach ($service in $readServices) {
  if ($service -eq "sts") { continue }
  $has = $false
  foreach ($pattern in $allowed) { if ($pattern -like "${service}:*") { $has = $true; break } }
  if (-not $has) { $noRead += $service }
}

Write-Host ""
Write-Host "Write actions covered by the policy : $covered"
Write-Host ("Done by a person or CI (expected)   : {0}  {1}" -f $manual.Count, ($manual -join ", "))
Write-Host ("NOT COVERED                         : {0}" -f $missing.Count)
foreach ($item in $missing) { Write-Host "   $item" }
if ($noRead.Count -gt 0) { Write-Host ("Services read in history but with no allow rule: {0}" -f ($noRead -join ", ")) }
if ($missing.Count -gt 0) { exit 1 }