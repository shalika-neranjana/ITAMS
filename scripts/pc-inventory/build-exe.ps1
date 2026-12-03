<#
.SYNOPSIS
  Builds PcInventory.exe (no extra tools needed - uses the C# compiler built into Windows).
  The function URL and token are read from .env.local and baked into the exe.
.EXAMPLE
  .\build-exe.ps1
#>
param([string]$Output = "PcInventory.exe")
$ErrorActionPreference = 'Stop'
$dir = $PSScriptRoot
$envFile = Join-Path $dir '.env.local'
if (-not (Test-Path $envFile)) { throw ".env.local not found (needs ITAMS_ENDPOINT and ITAMS_TOKEN)." }

$cfg = @{}
Get-Content $envFile | ForEach-Object { if ($_ -match '^\s*([A-Z_]+)=(.*)$') { $cfg[$Matches[1]] = $Matches[2].Trim() } }
if (-not $cfg.ITAMS_ENDPOINT -or -not $cfg.ITAMS_TOKEN) { throw 'ITAMS_ENDPOINT / ITAMS_TOKEN missing in .env.local' }

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw 'csc.exe not found (.NET Framework 4 is required).' }

$build = Join-Path $dir 'build'
New-Item -ItemType Directory -Force $build | Out-Null
$src = Join-Path $build 'PcInventory.generated.cs'
(Get-Content (Join-Path $dir 'PcInventory.cs') -Raw -Encoding UTF8).Replace('__ENDPOINT__', $cfg.ITAMS_ENDPOINT).Replace('__TOKEN__', $cfg.ITAMS_TOKEN) |
  Set-Content $src -Encoding UTF8

$out = Join-Path $dir $Output
& $csc /nologo /target:exe /optimize+ /r:System.Web.Extensions.dll /out:$out "/resource:$(Join-Path $dir 'Send-PcInventory.ps1'),Send-PcInventory.ps1" $src
if ($LASTEXITCODE -ne 0) { throw 'Compile failed.' }
Remove-Item $build -Recurse -Force
Write-Host "Built $out"
