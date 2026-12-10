<#
  Read-only. Summarises which AWS API calls the Terraform user made, from CloudTrail
  Event History (management events, last 90 days).
  Run:  powershell -ExecutionPolicy Bypass -File scripts\terraform-usage.ps1
#>
param(
  [string]$Profile = "docintel-tf",
  [string]$UserName = "docintel-terraform",
  [string[]]$Regions = @("ap-south-1", "us-east-1"),
  [string]$OutFile = "terraform-usage.txt"
)

$seen = @{}

foreach ($region in $Regions) {
  Write-Host "Reading events in $region (this can take a few minutes)..."
  $lines = & aws cloudtrail lookup-events --lookup-attributes "AttributeKey=Username,AttributeValue=$UserName" --max-items 100000 --query "Events[].[EventSource,EventName,ReadOnly]" --output text --profile $Profile --region $region 2>$null

  if ($LASTEXITCODE -ne 0) {
    Write-Host "  could not read $region"
    continue
  }

  foreach ($line in $lines) {
    $parts = $line -split "\s+"
    if ($parts.Count -lt 3) { continue }

    $service = $parts[0] -replace "\.amazonaws\.com$", ""
    if ($service -eq "monitoring") { $service = "cloudwatch" }

    $key = "{0}:{1}" -f $service, $parts[1]
    if (-not $seen.ContainsKey($key)) {
      $seen[$key] = @{ Count = 0; ReadOnly = $parts[2] }
    }
    $seen[$key].Count++
  }
}

$write = $seen.GetEnumerator() | Where-Object { $_.Value.ReadOnly -ne "true" } | Sort-Object Name
$read  = $seen.GetEnumerator() | Where-Object { $_.Value.ReadOnly -eq "true" } | Sort-Object Name

$out = @()
$out += "# WRITE actions (they changed something): action  xCount"
$out += ($write | ForEach-Object { "{0}  x{1}" -f $_.Name, $_.Value.Count })
$out += ""
$out += "# READ-ONLY actions: distinct actions per service"
$out += ($read | Group-Object { $_.Name.Split(":")[0] } | Sort-Object Name | ForEach-Object { "{0}: {1}" -f $_.Name, $_.Count })
$out | Set-Content $OutFile

Write-Host ""
Write-Host ("{0} write actions, {1} read-only actions. Written to {2}" -f @($write).Count, @($read).Count, $OutFile)