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
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
public static class WinSnapHelper {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  public static List<object> Capture(uint ignorePid) {
    var list = new List<object>();
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd) || IsIconic(hWnd)) return true;
      uint pid; GetWindowThreadProcessId(hWnd, out pid);
      if (pid == ignorePid || pid == 0) return true;
      var cls = new StringBuilder(128); GetClassName(hWnd, cls, 128);
      string c = cls.ToString();
      if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "Windows.UI.Core.CoreWindow") return true;
      var sb = new StringBuilder(256); GetWindowText(hWnd, sb, 256);
      string title = sb.ToString().Trim();
      if (string.IsNullOrEmpty(title)) return true;
      RECT r; if (!GetWindowRect(hWnd, out r)) return true;
      int w = r.Right - r.Left, h = r.Bottom - r.Top;
      if (w < 160 || h < 120) return true;
      string proc = "";
      try { proc = Process.GetProcessById((int)pid).ProcessName; } catch {}
      if (string.IsNullOrEmpty(proc) || proc.Equals("explorer", StringComparison.OrdinalIgnoreCase) && c == "Progman") return true;
      list.Add(new { proc = proc, title = title, x = r.Left, y = r.Top, w = w, h = h });
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@
[WinSnapHelper]::Capture([uint32]$__p.myPid) | ConvertTo-Json -Compress