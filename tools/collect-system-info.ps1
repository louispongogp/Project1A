$ErrorActionPreference = "Stop"

try {
  $computerSystem = Get-CimInstance -ClassName Win32_ComputerSystem
  $bios = Get-CimInstance -ClassName Win32_BIOS
  if (-not $computerSystem -or -not $bios) {
    throw "Windows did not return computer system and BIOS information."
  }

  $machineName = ([string]$computerSystem.Name).Trim()
  $domain = ([string]$computerSystem.Domain).Trim()
  $domainName = if ($computerSystem.PartOfDomain -and $domain) {
    "$machineName.$domain"
  } else {
    $machineName
  }
  $serialNumber = ([string]$bios.SerialNumber).Trim()
  $systemInfo = [ordered]@{
    assetName = $machineName
    serialNumber = $serialNumber
    domainName = $domainName
    machineName = $machineName
    domain = $domain
    collectedAt = (Get-Date).ToUniversalTime().ToString("o")
  }

  $outputPath = Join-Path $env:TEMP "ict-asset-system-info.json"
  $json = $systemInfo | ConvertTo-Json
  $utf8WithoutBom = New-Object System.Text.UTF8Encoding
  [System.IO.File]::WriteAllText($outputPath, $json, $utf8WithoutBom)
  Write-Output "System information saved to $outputPath"
} catch {
  [Console]::Error.WriteLine("Could not collect Windows system information: $($_.Exception.Message)")
  exit 1
}
