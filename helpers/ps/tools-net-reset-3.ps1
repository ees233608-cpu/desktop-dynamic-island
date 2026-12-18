# ---- 参数读取（由 src/core/ps.js 通过环境变量 DI_PARAMS 传入 base64(JSON)）----
$__p = $null
if ($env:DI_PARAMS) {
  try { $__p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:DI_PARAMS)) | ConvertFrom-Json } catch { $__p = $null }
}
function __P($k) { if ($null -ne $__p -and $null -ne $__p.$k) { return $__p.$k } return $null }
# ---------------------------------------------------------------------------
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$path = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
$reg = Get-ItemProperty $path -ErrorAction SilentlyContinue
$hadProxy = ($reg.ProxyEnable -eq 1) -or (-not [string]::IsNullOrWhiteSpace($reg.AutoConfigURL))
Set-ItemProperty -Path $path -Name ProxyEnable -Value 0 -ErrorAction SilentlyContinue
Remove-ItemProperty -Path $path -Name AutoConfigURL -ErrorAction SilentlyContinue
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class WinInetRefresh {
  [DllImport("wininet.dll", SetLastError = true)]
  public static extern bool InternetSetOption(IntPtr hInternet, int dwOption, IntPtr lpBuffer, int lpdwBufferLength);
  public static void Notify() {
    InternetSetOption(IntPtr.Zero, 39, IntPtr.Zero, 0);
    InternetSetOption(IntPtr.Zero, 37, IntPtr.Zero, 0);
  }
}
"@
[WinInetRefresh]::Notify()
ipconfig /flushdns | Out-Null
@{ ok = $true; clearedProxy = [bool]$hadProxy } | ConvertTo-Json -Compress