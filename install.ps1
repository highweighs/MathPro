param(
  [switch]$CheckOnly
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

function Fail($message) {
  Write-Host "[FAIL] $message" -ForegroundColor Red
  exit 1
}

Write-Host "==============================================" -ForegroundColor Cyan
Write-Host " MathPro 2.0.0 - environment check / installer" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Fail "Node.js was not found. Install Node.js 20 or newer first."
}
$nodeVersion = (& node --version).Trim().TrimStart('v')
if ([version]$nodeVersion -lt [version]'20.0.0') {
  Fail "Node.js $nodeVersion is too old. Node.js 20 or newer is required."
}
Write-Host "[OK] Node.js $nodeVersion"

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Fail "npm was not found. Reinstall Node.js with npm included."
}
$npmVersion = (& npm --version).Trim()
Write-Host "[OK] npm $npmVersion"

if (Get-Command python -ErrorAction SilentlyContinue) {
  $pythonVersion = (& python --version 2>&1).Trim()
  Write-Host "[OK] $pythonVersion (optional, for checks and packaging)"
} else {
  Write-Host "[WARN] Python was not found. Static and desktop app still run; checks and ZIP packaging need Python 3.10+." -ForegroundColor Yellow
}

foreach ($required in @('index.html', 'css\app.css', 'js\app.js', 'vendor\katex\katex.min.css')) {
  if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $required))) {
    Fail "Missing project file: $required"
  }
}
Write-Host "[OK] Core project files are present"

if ($CheckOnly) {
  Write-Host "[OK] CheckOnly finished. No dependencies were installed." -ForegroundColor Green
  exit 0
}

Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
$env:ELECTRON_BUILDER_BINARIES_MIRROR = 'https://npmmirror.com/mirrors/electron-builder-binaries/'

Write-Host ""
Write-Host "[1/2] Installing desktop dependencies (Electron / electron-builder)..." -ForegroundColor Cyan
Write-Host "      Mirrors are configured for the China network."
& npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) {
  Fail "npm install failed. Check the network, npm registry and mirrors, then run this script again."
}

if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'node_modules\electron\dist\electron.exe'))) {
  Fail "Electron binary is missing after installation. Remove node_modules and retry."
}

Write-Host ""
Write-Host "[2/2] Installation finished." -ForegroundColor Green
Write-Host "  Static app : open index.html directly"
Write-Host "  Desktop app: npm run desktop"
Write-Host "  Portable EXE: npm run desktop:dist"
Write-Host "  ZIP package : npm run zip"
Write-Host ""
Write-Host "Note: ELECTRON_RUN_AS_NODE was cleared for this session." -ForegroundColor DarkGray