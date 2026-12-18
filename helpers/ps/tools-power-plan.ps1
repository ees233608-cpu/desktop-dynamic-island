# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
$g = $__p.guid
$res = powercfg /setactive $g 2>&1
if ($LASTEXITCODE -ne 0) {
  powercfg -duplicatescheme $g 2>&1 | Out-Null
  powercfg /setactive $g 2>&1 | Out-Null
}
powercfg /getactivescheme