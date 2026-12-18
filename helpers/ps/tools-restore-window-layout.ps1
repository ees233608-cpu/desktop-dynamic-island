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
public static class WinRestoreHelper {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  public static Dictionary<string, IntPtr> FindByProc(uint ignorePid) {
    var map = new Dictionary<string, IntPtr>(StringComparer.OrdinalIgnoreCase);
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd)) return true;
      uint pid; GetWindowThreadProcessId(hWnd, out pid);
      if (pid == ignorePid || pid == 0) return true;
      var sb = new StringBuilder(256); GetWindowText(hWnd, sb, 256);
      if (string.IsNullOrWhiteSpace(sb.ToString())) return true;
      try {
        string proc = Process.GetProcessById((int)pid).ProcessName;
        if (!map.ContainsKey(proc)) map[proc] = hWnd;
      } catch {}
      return true;
    }, IntPtr.Zero);
    return map;
  }
}
"@
$items = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($__p.jsonB64)) | ConvertFrom-Json
$map = [WinRestoreHelper]::FindByProc([uint32]$__p.myPid)
$cnt = 0
foreach ($it in $items) {
  if ($map.ContainsKey($it.proc)) {
    $h = $map[$it.proc]
    [WinRestoreHelper]::ShowWindow($h, 9) | Out-Null
    [WinRestoreHelper]::MoveWindow($h, [int]$it.x, [int]$it.y, [int]$it.w, [int]$it.h, $true) | Out-Null
    $cnt++
  }
}
Write-Output $cnt