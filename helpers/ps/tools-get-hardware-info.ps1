# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Clean-Mfg([string]$s) {
  if ([string]::IsNullOrWhiteSpace($s)) { return "" }
  $s = $s -replace '(?i)\b(COMPUTER|Corporation|Corp|Incorporated|Inc|Company|Co|Ltd|Limited|Technology|Technologies|GmbH|AG)\b\.?', ''
  $s = ($s -replace '\s+', ' ').Trim(' ', ',', '.', '-')
  return $s
}

$os  = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue | Select-Object -First 1
$cpu = Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1
$cs  = Get-CimInstance Win32_ComputerSystem -ErrorAction SilentlyContinue | Select-Object -First 1

$isLaptop = ($cs -and $cs.PCSystemType -eq 2)

# ---- 机型（笔记本显示整机型号）----
$modelText = ""
if ($cs) {
  $mfg = Clean-Mfg ([string]$cs.Manufacturer)
  $mod = ($cs.Model -replace '\s+', ' ').Trim()
  $generic = $mod -match '(?i)^(System Product Name|System Version|To Be Filled By O\.E\.M\.?|To be filled by O\.E\.M\.?|Default String|System Serial Number|None|Not Applicable|N/A)$'
  if ($mod -and -not $generic) {
    if ($mfg -and $mod -notlike "*$mfg*") { $modelText = "$mfg $mod" }
    else { $modelText = $mod }
  }
}

# ---- 内存 ----
$rams = @(Get-CimInstance Win32_PhysicalMemory -ErrorAction SilentlyContinue)
$ramTotalBytes = ($rams | Measure-Object -Property Capacity -Sum).Sum
if (-not $ramTotalBytes -or $ramTotalBytes -le 0) {
  if ($cs -and $cs.TotalPhysicalMemory -gt 0) { $ramTotalBytes = [double]$cs.TotalPhysicalMemory }
}
$ramTotalGb = if ($ramTotalBytes -gt 0) { [Math]::Round([double]$ramTotalBytes / 1GB) } else { 0 }
$ramSpeed = ($rams | Where-Object { $_.ConfiguredClockSpeed -gt 0 } | Select-Object -First 1).ConfiguredClockSpeed
if (-not $ramSpeed) { $ramSpeed = ($rams | Select-Object -First 1).Speed }

$smType = ($rams | Select-Object -First 1).SMBIOSMemoryType
$ddr = switch ([int]$smType) {
  20 { "DDR" } 21 { "DDR2" } 24 { "DDR3" } 26 { "DDR4" } 27 { "LPDDR" }
  28 { "LPDDR2" } 29 { "LPDDR3" } 30 { "LPDDR4" } 34 { "DDR5" } 35 { "LPDDR5" }
  default { "" }
}
$ramGroups = $rams | Group-Object Capacity | Sort-Object { [long]$_.Name } -Descending | ForEach-Object {
  $gb = [Math]::Round(([long]$_.Name) / 1GB)
  if ($_.Count -gt 1) { "${gb}GB×$($_.Count)" } else { "${gb}GB" }
}
$ramMeta = @($ddr, $(if ($ramSpeed) { "${ramSpeed}MHz" } else { "" }), ($ramGroups -join ' + ')) | Where-Object { $_ -ne "" }
$ramText = if ($ramMeta.Count -gt 0) { "$ramTotalGb GB ($($ramMeta -join ' '))" } elseif ($ramTotalGb -gt 0) { "$ramTotalGb GB" } else { "" }

# ---- 显卡 ----
$gpuRegs = @(Get-ItemProperty "HKLM:\SYSTEM\ControlSet001\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0*" -ErrorAction SilentlyContinue)
$gpuControllers = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch 'Basic Display|Virtual|OrayIdd|IddDriver|Parsec|Citrix|Remote Display' })
if ($gpuControllers.Count -eq 0) { $gpuControllers = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Select-Object -First 1) }
$gpus = @($gpuControllers | ForEach-Object {
  $gName = ([string]$_.Name).Trim()
  $regMatch = $gpuRegs | Where-Object {
    $d = ([string]$_.DriverDesc).Trim()
    $d -and ($d -eq $gName -or $gName -like "*$d*" -or $d -like "*$gName*")
  } | Select-Object -First 1
  $vramBytes = 0
  if ($regMatch -and $regMatch.'HardwareInformation.qwMemorySize' -gt 0) {
    $vramBytes = [double]$regMatch.'HardwareInformation.qwMemorySize'
  } elseif ($_.AdapterRAM -gt 0 -and $_.AdapterRAM -lt 0xFFFFFFFF) {
    $vramBytes = [double]$_.AdapterRAM
  }
  if ($vramBytes -ge 536870912) {
    $vramGb = [Math]::Round($vramBytes / 1GB)
    "$gName ($vramGb GB)"
  } else {
    $gName
  }
})
$gpuText = ($gpus -join ' / ')

# ---- 主板 ----
$mb = Get-CimInstance Win32_BaseBoard -ErrorAction SilentlyContinue | Select-Object -First 1
$mbText = ""
if ($mb -and ($mb.Product -or $mb.Manufacturer)) {
  $mbMfg = Clean-Mfg ([string]$mb.Manufacturer)
  $mbProduct = ([string]$mb.Product).Trim()
  $mbText = "$mbMfg $mbProduct".Trim()
}
if (-not $mbText -and $cs) { $mbText = $modelText }
if (-not $mbText) { $mbText = "未知" }

# ---- 显示器 ----
$monName = ""
$mon = Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction SilentlyContinue | Select-Object -First 1
if ($mon -and $mon.UserFriendlyName) {
  $monName = ([System.Text.Encoding]::ASCII.GetString(($mon.UserFriendlyName | Where-Object { $_ -ne 0 }))).Trim()
}
if (-not $monName -and $isLaptop) { $monName = "内置屏幕" }

# ---- 硬盘 ----
$disks = @(Get-CimInstance Win32_DiskDrive -ErrorAction SilentlyContinue | Where-Object { ([string]$_.MediaType) -notmatch 'Removable' })
$diskText = ($disks | Select-Object -First 2 | ForEach-Object { "$($_.Model.Trim()) ($([Math]::Round($_.Size / 1GB)) GB)" }) -join ' / '

# ---- 网卡 ----
$nic = Get-CimInstance Win32_NetworkAdapter -ErrorAction SilentlyContinue | Where-Object {
  $_.PhysicalAdapter -eq $true -and $_.Name -notmatch 'Virtual|Loopback|WAN|Bluetooth|TAP|Tunnel|Meta|Clash|WireGuard|Hyper-V|ZeroTier|VPN|Miniport'
} | Select-Object -First 1 -ExpandProperty Name
if (-not $nic) {
  $nic = Get-CimInstance Win32_NetworkAdapter -ErrorAction SilentlyContinue | Where-Object { $_.NetEnabled -eq $true } | Select-Object -First 1 -ExpandProperty Name
}

# ---- 声卡 ----
$snds = @(Get-CimInstance Win32_SoundDevice -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq 'OK' -and $_.Name -notmatch 'Virtual' } | Select-Object -ExpandProperty Name)

# ---- 电池（笔记本）----
$batText = ""
$bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
if ($bat) {
  $pct = $bat.EstimatedChargeRemaining
  $design = [double]$bat.DesignCapacity
  $full = [double]$bat.FullChargeCapacity
  $health = if ($design -gt 0) { [Math]::Round(($full / $design) * 100) } else { $null }
  $parts = @()
  if ($null -ne $pct) { $parts += "剩余 $pct%" }
  if ($null -ne $health) { $parts += "健康 $health%" }
  if ($design -gt 0) { $parts += "设计 $([Math]::Round($design / 1000))Wh" }
  $batText = if ($parts.Count -gt 0) { ($parts -join ' · ') } else { "有电池" }
}

$out = @{
  model   = $modelText
  os      = if ($os) { "$($os.Caption.Trim() -replace '^Microsoft\s+', '') ($($os.OSArchitecture))" } else { "Windows" }
  cpu     = if ($cpu) { "$($cpu.Name.Trim()) ($($cpu.NumberOfCores)核$($cpu.NumberOfLogicalProcessors)线程)" } else { "" }
  ram     = $ramText
  gpu     = $gpuText
  board   = $mbText
  monitor = $monName
  disk    = $diskText
  nic     = if ($nic) { $nic.Trim() } else { "" }
  sound   = ($snds | Select-Object -First 2) -join ' / '
  battery = $batText
}
$out | ConvertTo-Json -Compress
