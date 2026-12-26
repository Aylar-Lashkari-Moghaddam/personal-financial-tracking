$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'pft-processes.ps1')

$StatusUrl = 'http://127.0.0.1:8000/api/session/status'
$GraceSeconds = 6
$seenActive = $false
$idleSince = $null
$backendDownPolls = 0

$pidFile = Get-PftWatcherPidFile
New-Item -ItemType Directory -Force -Path (Get-PftLogsDir) | Out-Null
Set-Content -LiteralPath $pidFile -Value $PID -Encoding ascii

try {
    while ($true) {
        Start-Sleep -Seconds 1

        try {
            $status = Invoke-RestMethod -Uri $StatusUrl -TimeoutSec 2 -ErrorAction Stop
            $backendDownPolls = 0
        } catch {
            $backendDownPolls++
            $idleSince = $null
            # Backend was stopped manually or stopped responding: leave quietly.
            if ($backendDownPolls -ge 5) {
                exit 0
            }
            continue
        }

        $active = [int]$status.active_clients

        if ($active -gt 0) {
            # At least one app tab is open: keep running.
            $seenActive = $true
            $idleSince = $null
            continue
        }

        if (-not $seenActive) {
            # Wait until the first tab has connected in this session.
            continue
        }

        if ($null -eq $idleSince) {
            $idleSince = Get-Date
            continue
        }

        if (((Get-Date) - $idleSince).TotalSeconds -ge $GraceSeconds) {
            # Every app tab is closed (or the browser exited): stop backend + frontend.
            Stop-PftServices | Out-Null
            exit 0
        }
    }
} finally {
    # Remove the PID file only if it still points to this watchdog.
    try {
        if (Test-Path -LiteralPath $pidFile) {
            $recorded = Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1
            if ([string]$recorded -eq [string]$PID) {
                Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {
        # Best-effort cleanup only.
    }
}
