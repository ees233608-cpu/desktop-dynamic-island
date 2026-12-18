# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$cores = [Math]::Max(1, [Environment]::ProcessorCount)
$p1 = @{}
Get-Process -ErrorAction SilentlyContinue | ForEach-Object {
  try { $p1[$_.Id] = $_.TotalProcessorTime.TotalMilliseconds } catch {}
}
Start-Sleep -Milliseconds 350
$list = @()
Get-Process -ErrorAction SilentlyContinue | ForEach-Object {
  try {
    if ($_.Id -eq 0 -or $_.Id -eq $PID -or $_.ProcessName -eq 'Idle') { return }
    $cpuPct = 0
    if ($p1.ContainsKey($_.Id)) {
      $delta = $_.TotalProcessorTime.TotalMilliseconds - $p1[$_.Id]
      $cpuPct = [Math]::Round(($delta / (350.0 * $cores)) * 100, 1)
      if ($cpuPct -lt 0) { $cpuPct = 0 }
      if ($cpuPct -gt 100) { $cpuPct = 100 }
    }
    $memMb = [Math]::Round($_.WorkingSet64 / 1MB, 0)
    $list += [PSCustomObject]@{ name = $_.ProcessName; cpu = $cpuPct; memMb = $memMb; pid = $_.Id }
  } catch {}
}
$topCpu = @($list | Sort-Object cpu -Descending | Select-Object -First 3)
$topRam = @($list | Sort-Object memMb -Descending | Select-Object -First 3)
@{ cpu = $topCpu; ram = $topRam } | ConvertTo-Json -Compress -Depth 3