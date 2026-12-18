# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class WinAlphaHelper {
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
  [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
  [DllImport("user32.dll")] public static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint crKey, byte bAlpha, uint dwFlags);
  public static bool SetAlpha(long hVal, byte alpha) {
    IntPtr h = new IntPtr(hVal);
    int ex = GetWindowLong(h, -20);
    SetWindowLong(h, -20, ex | 0x80000);
    return SetLayeredWindowAttributes(h, 0, alpha, 2);
  }
}
"@
[WinAlphaHelper]::SetAlpha([long]$__p.hwnd, [byte]$__p.alpha)