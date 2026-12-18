# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$list = @()
if (Test-Path $path) {
  $item = Get-ItemProperty -Path $path -ErrorAction SilentlyContinue
  $item.PSObject.Properties | Where-Object { $_.Name -notmatch '^PS(Path|ParentPath|ChildName|Drive|Provider)$' } | ForEach-Object {
    $list += [PSCustomObject]@{ name = [string]$_.Name; command = [string]$_.Value }
  }
}
$list | ConvertTo-Json -Compress