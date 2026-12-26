[CmdletBinding()]
param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'pft-processes.ps1')
$BackendDir = Join-Path $Root 'backend'
$FrontendDir = Join-Path $Root 'frontend'
$Python = Join-Path $BackendDir '.venv\Scripts\python.exe'
$LogDir = Join-Path $Root 'logs'
$AppUrl = 'http://127.0.0.1:5173'
$HealthUrl = 'http://127.0.0.1:8000/api/health'

function Test-Listening([int]$Port) {
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Wait-Url([string]$Url, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
            if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) {
                return $true
            }
        } catch {
            # Not ready yet; keep waiting.
        }
        Start-Sleep -Milliseconds 400
    }
    return $false
}

function Show-LogTail([string]$Path) {
    if (Test-Path $Path) {
        $tail = Get-Content -Path $Path -Tail 15 -ErrorAction SilentlyContinue
        if ($tail) {
            Write-Host "--- $Path ---" -ForegroundColor DarkYellow
            $tail | ForEach-Object { Write-Host $_ }
        }
    }
}

Write-Host 'Personal Financial Tracking - starting...'

if (-not (Test-Path $Python)) {
    Write-Host 'ERROR: backend Python environment was not found (backend\.venv).' -ForegroundColor Red
    Write-Host 'Setup: cd backend; python -m venv .venv; .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt'
    exit 1
}

if (-not (Test-Path (Join-Path $FrontendDir 'node_modules'))) {
    Write-Host 'ERROR: frontend dependencies were not found (frontend\node_modules).' -ForegroundColor Red
    Write-Host 'Setup: cd frontend; npm install'
    exit 1
}

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

if (Test-Listening 8000) {
    Write-Host 'Backend is already running on 127.0.0.1:8000.'
} else {
    Write-Host 'Starting backend on 127.0.0.1:8000...'
    Start-Process -FilePath $Python `
        -ArgumentList @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000') `
        -WorkingDirectory $BackendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'backend.log') `
        -RedirectStandardError (Join-Path $LogDir 'backend.err.log') | Out-Null
}

if (Test-Listening 5173) {
    Write-Host 'Frontend is already running on 127.0.0.1:5173.'
} else {
    Write-Host 'Starting frontend on 127.0.0.1:5173...'
    Start-Process -FilePath 'cmd.exe' `
        -ArgumentList @('/c', 'npm run dev') `
        -WorkingDirectory $FrontendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'frontend.log') `
        -RedirectStandardError (Join-Path $LogDir 'frontend.err.log') | Out-Null
}

if (-not (Wait-Url $HealthUrl 30)) {
    Write-Host 'ERROR: the backend did not become ready. Check the log below.' -ForegroundColor Red
    Show-LogTail (Join-Path $LogDir 'backend.err.log')
    Show-LogTail (Join-Path $LogDir 'backend.log')
    exit 1
}

if (-not (Wait-Url $AppUrl 30)) {
    Write-Host 'ERROR: the frontend did not become ready. Check the log below.' -ForegroundColor Red
    Show-LogTail (Join-Path $LogDir 'frontend.err.log')
    Show-LogTail (Join-Path $LogDir 'frontend.log')
    exit 1
}

# Watchdog: stops backend + frontend a few seconds after the last app tab closes.
if (-not (Get-PftWatcherProcess)) {
    $watchScript = Join-Path $PSScriptRoot 'watch-pft.ps1'
    $watchProcess = Start-Process -FilePath 'powershell.exe' `
        -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$watchScript`"") `
        -WorkingDirectory $Root `
        -WindowStyle Hidden -PassThru
    if ($watchProcess) {
        Set-Content -LiteralPath (Get-PftWatcherPidFile) -Value $watchProcess.Id -Encoding ascii
    }
}

if (-not $NoBrowser) {
    Start-Process $AppUrl
    Write-Host 'PFT is ready: http://127.0.0.1:5173 (opened in your browser).'
} else {
    Write-Host 'PFT is ready: http://127.0.0.1:5173'
}
Write-Host 'To stop PFT, run stop-pft.bat. Logs are in the logs folder.'
exit 0
