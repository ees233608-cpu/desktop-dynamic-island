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
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class WinInfo {
  public long hwnd;
  public string title;
  public bool pinned;
}
public static class WinEnum {
  private delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll")] private static extern int GetWindowLong(IntPtr h, int idx);
  public static List<WinInfo> GetAll(uint ignorePid) {
    var list = new List<WinInfo>();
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
      list.Add(new WinInfo { hwnd = h.ToInt64(), title = t, pinned = (ex & 0x0008) != 0 });
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@
$arr = @([WinEnum]::GetAll($__p.myPid))
if ($arr.Count -eq 0) { Write-Output "[]" } else { ConvertTo-Json -InputObject $arr -Compress }