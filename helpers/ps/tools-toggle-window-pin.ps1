# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class WinPin {
  [DllImport("user32.dll")] private static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] private static extern int GetWindowLong(IntPtr h, int idx);
  [DllImport("user32.dll")] private static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  public static string Toggle(long hVal) {
    IntPtr h = new IntPtr(hVal);
    if (!IsWindow(h)) return "ERR";
    int ex = GetWindowLong(h, -20);
    bool isTop = (ex & 0x0008) != 0;
    SetWindowPos(h, isTop ? new IntPtr(-2) : new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
    var sb = new StringBuilder(256); GetWindowText(h, sb, 256);
    return (isTop ? "0|" : "1|") + sb.ToString().Trim();
  }
}
"@
Write-Output ([WinPin]::Toggle($__p.hwndNum))