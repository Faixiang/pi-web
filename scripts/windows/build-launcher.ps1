# Build the one-click launcher.
#
# The launcher is a Windows executable that starts the build and opens the
# browser. It calls the same guardian script the scheduled tasks call, so the
# two paths cannot drift apart.
#
# It needs no toolchain beyond Windows: the .NET Framework compiler ships
# with the system.
#
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/windows/build-launcher.ps1

[CmdletBinding()]
param(
    [string]$SourceDir,
    [string]$OutDir = 'P:\Github\Tool\scripts',
    [string]$DesktopExe = "$([Environment]::GetFolderPath('Desktop'))\Pi Web 98.exe",
    [switch]$SkipIcon
)

$ErrorActionPreference = 'Stop'

# $PSScriptRoot is not set while the parameters' defaults are evaluated, so
# the source directory is resolved here instead. The script lives in
# scripts/windows/, so that is where the sources are too.
if (-not $SourceDir) { $SourceDir = $PSScriptRoot }

$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) {
    Write-Error "missing the C# compiler: $csc"
    exit 1
}

New-Item -ItemType Directory -Path $OutDir -Force | Out-Null

Write-Host 'compiling the launcher'
& $csc -nologo -target:winexe -out:"$OutDir\PiWeb98.exe" `
    -reference:System.Windows.Forms.dll -reference:System.Drawing.dll `
    "$SourceDir\PiWeb98.cs"
if ($LASTEXITCODE -ne 0) { Write-Error "the launcher did not compile"; exit 1 }

Write-Host 'compiling the icon setter'
& $csc -nologo -target:exe -out:"$OutDir\SetExeIcon.exe" `
    -reference:System.Drawing.dll `
    "$SourceDir\SetExeIcon.cs"
if ($LASTEXITCODE -ne 0) { Write-Error "the icon setter did not compile"; exit 1 }

if (-not $SkipIcon) {
    $repoRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
    $icon = [System.IO.Path]::GetFullPath((Join-Path $repoRoot 'public\icons\win98\launcher.ico'))
    if (-not (Test-Path $icon)) { Write-Error "missing the launcher icon: $icon"; exit 1 }

    $targets = @("$OutDir\PiWeb98.exe")
    if ($DesktopExe -and (Test-Path (Split-Path $DesktopExe -Parent))) {
        Copy-Item "$OutDir\PiWeb98.exe" $DesktopExe -Force
        $targets += $DesktopExe
    }
    Write-Host 'setting the icon'
    & "$OutDir\SetExeIcon.exe" $icon @targets
}

Write-Host ''
Write-Host "launcher: $OutDir\PiWeb98.exe"
if ($DesktopExe) { Write-Host "on the desktop: $DesktopExe" }
