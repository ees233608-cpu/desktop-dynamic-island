# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$targets = @($__p.targets)
$closed = @()
foreach ($t in $targets) {
  if (-not $t) { continue }
  $procs = @(Get-Process -Name $t -ErrorAction SilentlyContinue)
  if ($procs.Count -eq 0) { continue }
  # 1) 先优雅关闭：向主窗口发送关闭消息（Excel/Word 会提示保存）
  foreach ($p in $procs) {
    try {
      if ($p.MainWindowHandle -ne 0) { $p.CloseMainWindow() | Out-Null }
    } catch {}
  }
  # 2) 等待最多 1.5 秒让它自行退出
  $deadline = (Get-Date).AddMilliseconds(1500)
  while ((Get-Date) -lt $deadline) {
    $still = @(Get-Process -Name $t -ErrorAction SilentlyContinue)
    if ($still.Count -eq 0) { break }
    Start-Sleep -Milliseconds 160
  }
  # 3) 仍在运行（微信/钉钉/飞书关闭窗口后驻留托盘，或未响应）→ 强制结束，确保真的关掉
  $still = @(Get-Process -Name $t -ErrorAction SilentlyContinue)
  if ($still.Count -gt 0) {
    foreach ($p in $still) {
      try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
    }
    Start-Sleep -Milliseconds 200
    $still = @(Get-Process -Name $t -ErrorAction SilentlyContinue)
  }
  if ($still.Count -eq 0 -and ($closed -notcontains $t)) { $closed += $t }
}
$closed -join ','