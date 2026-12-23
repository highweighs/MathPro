param(
  [string]$Setup = "D:\project1\demo1\mathpro\desktop\release\MathPro-Setup-2.0.0.exe",
  [string]$InstallDir = "D:\project1\demo1\mathpro\.tmp-install",
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'

if ($Uninstall) {
  $uninstaller = Join-Path $InstallDir 'Uninstall MathPro.exe'
  if (-not (Test-Path -LiteralPath $uninstaller)) {
    throw "Uninstaller not found: $uninstaller"
  }
  $p = Start-Process -FilePath $uninstaller -ArgumentList '/S' -Wait -PassThru
  Write-Host "[OK] Uninstall exit code: $($p.ExitCode)"
  Start-Sleep -Seconds 2
  if (Test-Path -LiteralPath $InstallDir) {
    Remove-Item -LiteralPath $InstallDir -Recurse -Force
  }
  Write-Host "[OK] Temporary installation removed"
  exit 0
}

if (-not (Test-Path -LiteralPath $Setup)) {
  throw "Installer not found: $Setup"
}
if (Test-Path -LiteralPath $InstallDir) {
  Remove-Item -LiteralPath $InstallDir -Recurse -Force
}

$p = Start-Process -FilePath $Setup -ArgumentList @('/S', "/D=$InstallDir") -Wait -PassThru
Write-Host "[INFO] Installer exit code: $($p.ExitCode)"
if ($p.ExitCode -ne 0) {
  throw "Installer failed with exit code $($p.ExitCode)"
}
if (-not (Test-Path -LiteralPath (Join-Path $InstallDir 'MathPro.exe'))) {
  throw "Installed MathPro.exe was not found"
}
Write-Host "[OK] Installed application exists at $InstallDir"
Get-ChildItem -LiteralPath $InstallDir | Select-Object -First 10 Name