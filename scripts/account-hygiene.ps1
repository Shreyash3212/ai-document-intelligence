<#
  Read-only checks of the AWS account's basic security hygiene. Changes nothing.
  Run:  powershell -ExecutionPolicy Bypass -File scripts\account-hygiene.ps1
#>
param(
  [string]$Profile = "docintel-tf",
  [string]$StateBucket = $env:DOCINTEL_STATE_BUCKET,
  [string]$DocumentsBucket = $env:DOCINTEL_DOCS_BUCKET,
  [string]$Region = "ap-south-1"
)

if (-not $StateBucket -or -not $DocumentsBucket) {
  Write-Host "Set -StateBucket and -DocumentsBucket, or the DOCINTEL_STATE_BUCKET and DOCINTEL_DOCS_BUCKET environment variables."
  exit 1
}

$script:failures = 0
$script:warnings = 0

function Say([string]$status, [string]$label, [string]$detail = "") {
  if ($status -eq "FAIL") { $script:failures++ }
  if ($status -eq "WARN") { $script:warnings++ }
  $line = "[{0}] {1}" -f $status, $label
  if ($detail) { $line += "  ->  $detail" }
  Write-Host $line
}

function AwsText([string[]]$CliArgs) {
  $out = & aws @CliArgs --profile $Profile --region $Region --output text 2>$null
  if ($LASTEXITCODE -ne 0) { return $null }
  return (($out -join "`n").Trim())
}

function AwsJson([string[]]$CliArgs) {
  $out = & aws @CliArgs --profile $Profile --region $Region --output json 2>$null
  if ($LASTEXITCODE -ne 0) { return $null }
  return (($out -join "`n") | ConvertFrom-Json)
}

$account = AwsText @("sts", "get-caller-identity", "--query", "Account")
if (-not $account) {
  Write-Host "Cannot call AWS with profile '$Profile'. Check your credentials."
  exit 1
}
Write-Host "Checking account $account with profile $Profile"
Write-Host ""

Write-Host "== Root user =="
$summary = AwsJson @("iam", "get-account-summary")
$map = $summary.SummaryMap
if ($map.AccountMFAEnabled -eq 1) {
  Say "PASS" "Root user has MFA"
} else {
  Say "FAIL" "Root user has NO MFA" "Sign in as root, Security credentials, Assign MFA device"
}
if ($map.AccountAccessKeysPresent -eq 0) {
  Say "PASS" "Root user has no access keys"
} else {
  Say "FAIL" "Root user HAS access keys" "Delete them under Security credentials"
}

Write-Host ""
Write-Host "== IAM users and keys =="
$b64 = $null
for ($i = 0; $i -lt 10 -and -not $b64; $i++) {
  $null = AwsText @("iam", "generate-credential-report")
  $b64 = AwsText @("iam", "get-credential-report", "--query", "Content")
  if (-not $b64) { Start-Sleep -Seconds 2 }
}

if ($b64) {
  $csv = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b64))
  $rows = $csv | ConvertFrom-Csv
  $now = (Get-Date).ToUniversalTime()
  $invariant = [System.Globalization.CultureInfo]::InvariantCulture
  $roundtrip = [System.Globalization.DateTimeStyles]::RoundtripKind

  foreach ($row in ($rows | Where-Object { $_.user -ne "<root_account>" })) {
    $name = $row.user

    if ($row.password_enabled -eq "true" -and $row.mfa_active -ne "true") {
      Say "FAIL" "IAM user '$name' has a console password but no MFA"
    }

    foreach ($n in 1, 2) {
      if ($row."access_key_${n}_active" -ne "true") { continue }

      $rotated = [datetime]::Parse($row."access_key_${n}_last_rotated", $invariant, $roundtrip)
      $age = [int]($now - $rotated).TotalDays
      if ($age -gt 90) {
        Say "WARN" "IAM user '$name' access key $n is $age days old" "rotate it"
      } else {
        Say "PASS" "IAM user '$name' access key $n is $age days old"
      }

      $usedText = $row."access_key_${n}_last_used_date"
      if ($usedText -eq "N/A") {
        Say "WARN" "IAM user '$name' access key $n has never been used" "delete it if not needed"
      } else {
        $used = [datetime]::Parse($usedText, $invariant, $roundtrip)
        $idle = [int]($now - $used).TotalDays
        if ($idle -gt 30) {
          Say "WARN" "IAM user '$name' access key $n unused for $idle days" "delete it if not needed"
        }
      }
    }
  }
} else {
  Say "WARN" "Could not read the IAM credential report"
}

$admins = AwsJson @("iam", "list-entities-for-policy", "--policy-arn", "arn:aws:iam::aws:policy/AdministratorAccess")
$adminUsers = @($admins.PolicyUsers | ForEach-Object { $_.UserName })
if ($adminUsers.Count -gt 0) {
  Say "WARN" "AdministratorAccess is attached to IAM user(s): $($adminUsers -join ', ')" "known; a scoped deploy role is the next step"
} else {
  Say "PASS" "No IAM user has AdministratorAccess"
}

Write-Host ""
Write-Host "== S3 =="
$bpa = AwsJson @("s3control", "get-public-access-block", "--account-id", $account)
if ($bpa) {
  $c = $bpa.PublicAccessBlockConfiguration
  if ($c.BlockPublicAcls -and $c.IgnorePublicAcls -and $c.BlockPublicPolicy -and $c.RestrictPublicBuckets) {
    Say "PASS" "Account-level S3 Block Public Access is fully on"
  } else {
    Say "FAIL" "Account-level S3 Block Public Access is only partly on"
  }
} else {
  Say "FAIL" "Account-level S3 Block Public Access is not configured" "aws s3control put-public-access-block --account-id $account --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
}

function CheckBucket([string]$bucket, [bool]$requireVersioning) {
  $pab = AwsJson @("s3api", "get-public-access-block", "--bucket", $bucket)
  if ($pab) {
    $b = $pab.PublicAccessBlockConfiguration
    if ($b.BlockPublicAcls -and $b.IgnorePublicAcls -and $b.BlockPublicPolicy -and $b.RestrictPublicBuckets) {
      Say "PASS" "Bucket $bucket blocks all public access"
    } else {
      Say "FAIL" "Bucket $bucket does not block all public access"
    }
  } else {
    Say "FAIL" "Bucket $bucket has no public access block"
  }

  $enc = AwsText @("s3api", "get-bucket-encryption", "--bucket", $bucket, "--query", "ServerSideEncryptionConfiguration.Rules[0].ApplyServerSideEncryptionByDefault.SSEAlgorithm")
  if ($enc) { Say "PASS" "Bucket $bucket is encrypted at rest ($enc)" } else { Say "FAIL" "Bucket $bucket has no default encryption" }

  $ver = AwsText @("s3api", "get-bucket-versioning", "--bucket", $bucket, "--query", "Status")
  if ($requireVersioning) {
    if ($ver -eq "Enabled") { Say "PASS" "Bucket $bucket has versioning" } else { Say "FAIL" "Bucket $bucket has no versioning" "state files need it" }
  }
}

CheckBucket $StateBucket $true
CheckBucket $DocumentsBucket $false

Write-Host ""
Write-Host "== Cost and audit =="
$budgets = AwsJson @("budgets", "describe-budgets", "--account-id", $account)
$budgetList = @($budgets.Budgets)
if ($budgetList.Count -gt 0) {
  Say "PASS" "$($budgetList.Count) budget(s) exist"
  $grossBudgets = @($budgetList | Where-Object { $_.CostTypes -and $_.CostTypes.IncludeCredit -eq $false })
  if ($grossBudgets.Count -gt 0) {
    Say "PASS" "A budget tracks gross usage (credits excluded)"
  } else {
    Say "WARN" "No budget excludes credits" "credits would hide your spending from the alerts"
  }
} else {
  Say "FAIL" "No cost budget exists"
}

$trails = AwsJson @("cloudtrail", "describe-trails")
$trailList = @($trails.trailList)
if ($trailList.Count -eq 0) {
  Say "FAIL" "No CloudTrail trail exists"
} else {
  foreach ($trail in $trailList) {
    $status = AwsJson @("cloudtrail", "get-trail-status", "--name", $trail.TrailARN)
    if ($status.IsLogging) { Say "PASS" "Trail $($trail.Name) is logging" } else { Say "FAIL" "Trail $($trail.Name) is NOT logging" }
    if ($trail.LogFileValidationEnabled) { Say "PASS" "Trail $($trail.Name) validates log files" } else { Say "WARN" "Trail $($trail.Name) has no log file validation" }
  }
}

Write-Host ""
Write-Host ("{0} failure(s), {1} warning(s)" -f $script:failures, $script:warnings)
if ($script:failures -gt 0) { exit 1 }