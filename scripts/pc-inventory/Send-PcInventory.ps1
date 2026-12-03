<#
.SYNOPSIS
  Collects this PC's hardware/OS details and sends them to ITAMS (Appwrite) as JSON.

.DESCRIPTION
  The Appwrite Function "pc-ingest" validates the JSON and creates or updates the
  matching row in the `assets` table. No Appwrite API key is stored on the PC -
  only the function URL and a shared ingest token.

.EXAMPLE
  .\Send-PcInventory.ps1 -Endpoint https://<id>.sgp.appwrite.run -Token "<ingest token>"

.EXAMPLE
  .\Send-PcInventory.ps1 -DryRun     # show the JSON without sending
#>
[CmdletBinding()]
param(
  # Function domain, e.g. https://pc-ingest.sgp.appwrite.run (or env ITAMS_ENDPOINT)
  [string]$Endpoint = $env:ITAMS_ENDPOINT,
  # Shared secret that matches INGEST_TOKEN on the function (or env ITAMS_TOKEN)
  [string]$Token = $env:ITAMS_TOKEN,
  # Optional location row id (e.g. "it", "hr"). Used only when the PC is first added.
  [string]$LocationId,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'

# PcInventory.exe sets ITAMS_EXE and draws the screen itself from these status lines.
$ui = [bool]$env:ITAMS_EXE
if ($ui) {
  [Console]::OutputEncoding = [Text.Encoding]::UTF8
  Write-Output 'STEP:collect'
}

function Get-First($value) { @($value)[0] }

$cs   = Get-CimInstance Win32_ComputerSystem
$bios = Get-CimInstance Win32_BIOS
$bb   = Get-CimInstance Win32_BaseBoard
$os   = Get-CimInstance Win32_OperatingSystem
$cpu  = Get-First (Get-CimInstance Win32_Processor)
$enc  = Get-First (Get-CimInstance Win32_SystemEnclosure)

$ramGb = [math]::Round($cs.TotalPhysicalMemory / 1GB)

$disks = @(Get-CimInstance Win32_DiskDrive | ForEach-Object {
  [pscustomobject]@{
    model   = ($_.Model -as [string]).Trim()
    sizeGb  = [math]::Round($_.Size / 1GB)
    media   = $_.MediaType
  }
})

# Physical, enabled network adapters with an IPv4 address.
$nics = @(Get-CimInstance Win32_NetworkAdapterConfiguration |
  Where-Object { $_.IPEnabled -and $_.MACAddress } |
  ForEach-Object {
    [pscustomobject]@{
      description = $_.Description
      mac         = $_.MACAddress
      ipv4        = @($_.IPAddress | Where-Object { $_ -match '^\d{1,3}(\.\d{1,3}){3}$' })
      # IPv4 address with its subnet mask (the two arrays line up by index)
      addresses   = @(for ($i = 0; $i -lt @($_.IPAddress).Count; $i++) {
        if (@($_.IPAddress)[$i] -match '^\d{1,3}(\.\d{1,3}){3}$') {
          [pscustomobject]@{ ip = @($_.IPAddress)[$i]; mask = @($_.IPSubnet)[$i] }
        }
      })
      gateway     = @($_.DefaultIPGateway | Where-Object { $_ -match '^\d{1,3}(\.\d{1,3}){3}$' })
      dhcp        = [bool]$_.DHCPEnabled
    }
  })

$machineGuid = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Cryptography' -Name MachineGuid).MachineGuid

$payload = [ordered]@{
  schema       = 1
  scannedAt    = (Get-Date).ToUniversalTime().ToString('o')
  hostname     = $env:COMPUTERNAME
  manufacturer = ($cs.Manufacturer -as [string]).Trim()
  model        = ($cs.Model -as [string]).Trim()
  serialNumber = ($bios.SerialNumber -as [string]).Trim()
  uuid         = (Get-CimInstance Win32_ComputerSystemProduct).UUID
  machineGuid  = $machineGuid
  boardSerial  = ($bb.SerialNumber -as [string]).Trim()
  chassisTypes = @($enc.ChassisTypes)
  hasBattery   = [bool](Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue)
  processor    = ($cpu.Name -as [string]).Trim()
  cores        = $cpu.NumberOfCores
  threads      = $cpu.NumberOfLogicalProcessors
  ramGb        = $ramGb
  disks        = $disks
  os           = ($os.Caption -as [string]).Trim()
  osVersion    = $os.Version
  osBuild      = $os.BuildNumber
  lastBoot     = $os.LastBootUpTime.ToUniversalTime().ToString('o')
  currentUser  = "$env:USERDOMAIN\$env:USERNAME"
  network      = $nics
}
if ($LocationId) { $payload.locationId = $LocationId }

$json = $payload | ConvertTo-Json -Depth 6

if ($DryRun) { $json; return }

if (-not $Endpoint -or -not $Token) {
  throw 'Set -Endpoint and -Token (or env ITAMS_ENDPOINT / ITAMS_TOKEN).'
}

if ($ui) {
  $summary = [ordered]@{
    hostname  = $env:COMPUTERNAME
    device    = "$($cs.Manufacturer) $($cs.Model)".Trim()
    serial    = ($bios.SerialNumber -as [string]).Trim()
    processor = ($cpu.Name -as [string]).Trim()
    ramGb     = $ramGb
    storage   = (@($disks | ForEach-Object { "$($_.sizeGb) GB" }) -join ' + ')
    os        = ($os.Caption -as [string]).Trim()
    ips       = @($nics | ForEach-Object { $_.addresses } | ForEach-Object { $_.ip })
    mac       = ($nics | Select-Object -First 1).mac
  }
  Write-Output ('SUMMARY:' + ($summary | ConvertTo-Json -Compress))
  Write-Output 'STEP:send'
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$body = [Text.Encoding]::UTF8.GetBytes($json)
$result = Invoke-RestMethod -Method Post -Uri $Endpoint -Body $body `
  -ContentType 'application/json; charset=utf-8' `
  -Headers @{ 'x-ingest-token' = $Token } -TimeoutSec 60

if ($ui) {
  Write-Output ('RESULT:' + ($result | ConvertTo-Json -Compress))
} else {
  Write-Host "ITAMS: $($result.action) asset $($result.assetTag) ($($result.assetId)); IP: $(@($result.ipAddresses) -join ', ')"
}
