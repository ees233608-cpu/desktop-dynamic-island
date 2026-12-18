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
using System.Windows.Forms;
public static class WinSnap {
  private delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll")] private static extern int GetWindowLong(IntPtr h, int idx);
  [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] private static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
  public static string SnapTopApp(uint ignorePid, string mode) {
    IntPtr target = IntPtr.Zero;
    string title = "";
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || IsIconic(h)) return true;
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid == ignorePid) return true;
      var cls = new StringBuilder(128); GetClassName(h, cls, 128);
      string c = cls.ToString();
      if (c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "Progman" || c == "WorkerW" ||
          c == "NotifyIconOverflowWindow" || c == "TaskListThumbnailWnd" || c == "Windows.UI.Core.CoreWindow" ||
          c == "ForegroundStaging" || c == "MultitaskingViewFrame" || c == "XamlExplorerHostIslandWindow" ||
          c == "DV2ControlHost" || c == "EdgeUiInputTopWndClass") return true;
      int ex = GetWindowLong(h, -20);
      if ((ex & 0x00000080) != 0) return true;
      int st = GetWindowLong(h, -16);
      if ((st & (0x00C00000 | 0x00040000)) == 0) return true;
      var sb = new StringBuilder(256); GetWindowText(h, sb, 256);
      string t = sb.ToString().Trim();
      if (t.Length == 0 || t == "桌面灵动岛" || t == "Program Manager") return true;
      target = h; title = t;
      return false;
    }, IntPtr.Zero);
    if (target == IntPtr.Zero) return "";
    ShowWindow(target, 9);
    var wa = Screen.FromHandle(target).WorkingArea;
    int x = wa.X, y = wa.Y, w = wa.Width, h2 = wa.Height;
    if (mode == "left") {
      w = wa.Width / 2;
    } else if (mode == "right") {
      x = wa.X + wa.Width / 2;
      w = wa.Width - wa.Width / 2;
    } else if (mode == "center") {
      w = (int)(wa.Width * 0.72);
      h2 = (int)(wa.Height * 0.82);
      x = wa.X + (wa.Width - w) / 2;
      y = wa.Y + (wa.Height - h2) / 2;
    }
    SetWindowPos(target, IntPtr.Zero, x, y, w, h2, 0x0004 | 0x0010);
    return title;
  }
}
"@ -ReferencedAssemblies System.Windows.Forms, System.Drawing
Write-Output ([WinSnap]::SnapTopApp($__p.myPid, $__p.safeMode))