# Brings up the local stack on Windows: Docker Desktop -> dev and test MySQL -> migrations.
# Usage: powershell -File scripts/dev-up.ps1   (then `npm run dev`, or preview_start "hexis-dev")
$ErrorActionPreference = 'Stop'

function Test-Docker {
  $j = Start-Job { docker info --format '{{.ServerVersion}}' 2>$null }
  $ok = (Wait-Job $j -Timeout 15) -and ((Receive-Job $j) -match '^\d')
  Stop-Job $j -ErrorAction SilentlyContinue
  return $ok
}

function Wait-Docker([int]$Seconds) {
  $until = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $until) {
    if (Test-Docker) { return $true }
    Start-Sleep 3
  }
  return $false
}

# Socket files left by the last shutdown cannot be deleted and block startup; renaming their folders works.
function Move-StaleSockets {
  $stamp = Get-Date -Format 'yyyyMMddHHmmss'
  foreach ($d in "$env:LOCALAPPDATA\Docker\run", "$env:LOCALAPPDATA\docker-secrets-engine") {
    if (Test-Path $d) { Rename-Item $d "$(Split-Path $d -Leaf).stale-$stamp" -ErrorAction SilentlyContinue }
  }
  New-Item -ItemType Directory "$env:LOCALAPPDATA\Docker\run" -Force | Out-Null
}

if (-not (Test-Docker)) {
  $running = Get-Process 'com.docker.backend' -ErrorAction SilentlyContinue
  if (-not ($running -and (Wait-Docker 60))) {
    Write-Host 'Starting Docker Desktop...'
    Get-Process | Where-Object { $_.Name -like '*docker*' } | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep 2
    Move-StaleSockets
    Start-Process 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
    if (-not (Wait-Docker 180)) { throw 'Docker Desktop still not running - check %LOCALAPPDATA%\Docker\log\host\com.docker.backend.exe.log' }
  }
}

Set-Location (Split-Path $PSScriptRoot -Parent)
docker compose up -d mysql mysql-test
foreach ($c in 'hexis-mysql', 'hexis-mysql-test') {
  for ($i = 0; $i -lt 30; $i++) {
    if ((docker inspect -f '{{.State.Health.Status}}' $c) -eq 'healthy') { break }
    Start-Sleep 2
  }
}
npm run db:migrate
# The test database lives in tmpfs, so it comes up empty every time.
$env:DATABASE_URL = 'mysql://root:test@127.0.0.1:3308/hexis_test'
npm run db:migrate
Remove-Item Env:DATABASE_URL
Write-Host 'Ready. Start the app with: npm run dev  (http://localhost:3000)'
