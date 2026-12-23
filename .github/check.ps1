param([string]$Script)
# Include a short failure summary in the GitHub check, even for private logs.
npm.cmd run $Script 2>&1 | Tee-Object -Variable lines | Out-Host
if ($LASTEXITCODE -ne 0) {
  $summary = ($lines | Select-Object -Last 35) -join " "
  Write-Output "::error::$($summary.Replace('%', '%25'))"
  exit 1
}
