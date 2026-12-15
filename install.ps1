$ErrorActionPreference = "Stop"

$RepoUrl = if ($env:DAILY_BRIEF_REPO) { $env:DAILY_BRIEF_REPO } else { "https://github.com/asheshthakur/morningbrief.git" }
$InstallDir = Join-Path $HOME "MorningBrief"

Write-Host ""
Write-Host "=== Daily Brief Agent Installer (Windows) ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Error: Node.js (v18+) is required. Install via: winget install OpenJS.NodeJS.LTS" -ForegroundColor Red
    exit 1
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "Error: Git is required. Install via: winget install Git.Git" -ForegroundColor Red
    exit 1
}

if (Test-Path (Join-Path $InstallDir ".git")) {
    Write-Host "Updating existing installation in $InstallDir..."
    git -C $InstallDir pull --ff-only
} else {
    Write-Host "Cloning Daily Brief Agent into $InstallDir..."
    git clone $RepoUrl $InstallDir
}

Set-Location $InstallDir
if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
    Copy-Item ".env.example" ".env"
}

Write-Host "Installing dependencies..."
npm install --no-audit --no-fund

Write-Host "Building application..."
npm run build

# Create Desktop launcher for Windows
$Desktop = [Environment]::GetFolderPath("Desktop")
if (Test-Path $Desktop) {
    $BatPath = Join-Path $Desktop "Daily Brief.bat"
    @"
@echo off
cd /d "$InstallDir"
npm run app
"@ | Out-File -FilePath $BatPath -Encoding ascii
    Write-Host "Created Desktop launcher: $BatPath" -ForegroundColor Green
}

Write-Host "Starting Daily Brief Agent..."
npm run app
