# Shared helpers for the PFT Windows launcher scripts (dot-source this file).

function Get-PftLogsDir {
    $root = Split-Path -Parent $PSScriptRoot
    return (Join-Path $root 'logs')
}

function Get-PftWatcherPidFile {
    return (Join-Path (Get-PftLogsDir) 'watchdog.pid')
}

function Get-PftWatcherProcess {
    # The watchdog PID is stored in logs\watchdog.pid (never scan all processes
    # by command line, which could match unrelated shells or tools).
    $pidFile = Get-PftWatcherPidFile
    if (-not (Test-Path -LiteralPath $pidFile)) {
        return $null
    }
    $raw = Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1
    $watchPid = 0
    if (-not [int]::TryParse([string]$raw, [ref]$watchPid)) {
        return $null
    }
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $watchPid" -ErrorAction SilentlyContinue
    if ($proc -and $proc.CommandLine -and ($proc.CommandLine -like '*watch-pft.ps1*')) {
        return $proc
    }
    return $null
}

function Stop-PftWatchers {
    $watcher = Get-PftWatcherProcess
    if ($watcher) {
        Stop-Process -Id $watcher.ProcessId -Force -ErrorAction SilentlyContinue
    }
    $pidFile = Get-PftWatcherPidFile
    if (Test-Path -LiteralPath $pidFile) {
        Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    }
}

function Get-PftListenerProcess([int]$Port, [string]$Pattern) {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $conn) {
        return $null
    }
    $ownerPid = $conn.OwningProcess
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $ownerPid" -ErrorAction SilentlyContinue
    if ($proc -and $proc.CommandLine -and ($proc.CommandLine -like "*$Pattern*")) {
        return $ownerPid
    }
    return $null
}

function Stop-PftServices {
    $targets = @(
        @{ Name = 'Backend';  Port = 8000; Pattern = 'uvicorn' },
        @{ Name = 'Frontend'; Port = 5173; Pattern = 'vite' }
    )
    $stopped = 0
    foreach ($target in $targets) {
        $port = $target['Port']
        $ownerPid = Get-PftListenerProcess -Port $port -Pattern $target['Pattern']
        if ($ownerPid) {
            try {
                Stop-Process -Id $ownerPid -Force -ErrorAction Stop
                Write-Host ("Stopped {0} (port {1})." -f $target['Name'], $port)
                $stopped++
            } catch {
                Write-Host ("WARNING: could not stop {0} (port {1}): {2}" -f $target['Name'], $port, $_.Exception.Message) -ForegroundColor Yellow
            }
        } elseif (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
            Write-Host ("Port {0} is used by another program; left untouched." -f $port) -ForegroundColor Yellow
        } else {
            Write-Host ("{0} is not running." -f $target['Name'])
        }
    }
    return $stopped
}
