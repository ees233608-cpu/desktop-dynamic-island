# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
public static class MemTrimHelper {
  [DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(IntPtr hProcess);
  public static int TrimAll() {
    int count = 0;
    foreach (var p in Process.GetProcesses()) {
      try {
        if (p.Id > 4 && p.WorkingSet64 > 20 * 1024 * 1024) {
          if (EmptyWorkingSet(p.Handle)) count++;
        }
      } catch {}
    }
    return count;
  }
}
"@
[MemTrimHelper]::TrimAll()