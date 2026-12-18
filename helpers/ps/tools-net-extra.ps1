# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$gw = ''
$speed = ''
try {
  $cfg = Get-NetIPConfiguration -ErrorAction SilentlyContinue | Where-Object { $_.IPv4DefaultGateway -ne $null } | Select-Object -First 1
  if ($cfg) {
    $gw = [string]$cfg.IPv4DefaultGateway.NextHop
    $ad = Get-NetAdapter -InterfaceIndex $cfg.InterfaceIndex -ErrorAction SilentlyContinue
    if ($ad -and $ad.LinkSpeed) { $speed = [string]$ad.LinkSpeed }
  }
} catch {}
$ssid = ''
$wifiPass = ''
try {
  $wlan = (netsh wlan show interfaces 2>$null) -join "`n"
  if ($wlan -match 'State\s*:\s*connected|状态\s*:\s*已连接') {
    if ($wlan -match '(?m)^\s*SSID\s*:\s*(.+)$') {
      $ssid = $Matches[1].Trim()
      if ($ssid) {
        $prof = (netsh wlan show profile name="$ssid" key=clear 2>$null) -join "`n"
        if ($prof -match '(?:Key Content|关键内容)\s*:\s*(.+)') {
          $wifiPass = $Matches[1].Trim()
        }
      }
    }
  }
} catch {}
@{ gateway = $gw; linkSpeed = $speed; ssid = $ssid; wifiPass = $wifiPass } | ConvertTo-Json -Compress