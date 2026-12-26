$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'pft-processes.ps1')

Write-Host 'Personal Financial Tracking - stopping...'

# Stop the watchdog first so it cannot restart anything while we tear down.
Stop-PftWatchers
$stopped = Stop-PftServices

if ($stopped -gt 0) {
    Write-Host 'PFT stopped. Your data is saved in backend\data\pft.sqlite3.'
}
exit 0
