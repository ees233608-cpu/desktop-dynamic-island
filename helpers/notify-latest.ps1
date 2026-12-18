param([long]$AfterId = 0)
$ErrorActionPreference = 'SilentlyContinue'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

$src = Join-Path $env:LOCALAPPDATA 'Microsoft\Windows\Notifications'
$tmp = Join-Path $env:TEMP ('di_wpn_' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
foreach ($f in 'wpndatabase.db','wpndatabase.db-wal','wpndatabase.db-shm') {
  $p = Join-Path $src $f
  if (Test-Path $p) { try { Copy-Item $p (Join-Path $tmp $f) -Force } catch {} }
}
$db = (Join-Path $tmp 'wpndatabase.db').Replace('\','\\')

$cs = @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class DiWpnNotify {
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern int sqlite3_open_v2(byte[] filename, out IntPtr db, int flags, IntPtr vfs);
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern int sqlite3_prepare_v2(IntPtr db, byte[] sql, int nByte, out IntPtr stmt, IntPtr tail);
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern int sqlite3_step(IntPtr stmt);
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern IntPtr sqlite3_column_text(IntPtr stmt, int col);
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern int sqlite3_column_bytes(IntPtr stmt, int col);
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern long sqlite3_column_int64(IntPtr stmt, int col);
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern int sqlite3_finalize(IntPtr stmt);
  [DllImport("winsqlite3.dll", CallingConvention=CallingConvention.Cdecl)]
  static extern int sqlite3_close(IntPtr db);

  static string ColText(IntPtr stmt, int c) {
    IntPtr p = sqlite3_column_text(stmt, c);
    int n = sqlite3_column_bytes(stmt, c);
    if (p == IntPtr.Zero || n <= 0) return "";
    byte[] buf = new byte[n];
    Marshal.Copy(p, buf, 0, n);
    return Encoding.UTF8.GetString(buf);
  }

  static string Esc(string s) {
    if (s == null) return "";
    var sb = new StringBuilder();
    foreach (char ch in s) {
      switch (ch) {
        case '\\': sb.Append("\\\\"); break;
        case '"': sb.Append("\\\""); break;
        case '\n': sb.Append("\\n"); break;
        case '\r': sb.Append("\\r"); break;
        case '\t': sb.Append("\\t"); break;
        default:
          if (ch < 32) sb.Append(" ");
          else sb.Append(ch);
          break;
      }
    }
    return sb.ToString();
  }

  public static string ReadLatest(string dbPath, long afterId) {
    IntPtr db;
    int rc = sqlite3_open_v2(Encoding.UTF8.GetBytes(dbPath + "\0"), out db, 1, IntPtr.Zero);
    if (rc != 0) return "{\"ok\":false,\"err\":\"open\",\"id\":0}";
    string sql = "select n.Id, cast(n.Payload as text), h.PrimaryId from Notification n left join NotificationHandler h on h.RecordId = n.HandlerId where n.Type = 'toast' and n.Id > " + afterId + " order by n.Id desc limit 1";
    IntPtr stmt;
    rc = sqlite3_prepare_v2(db, Encoding.UTF8.GetBytes(sql + "\0"), -1, out stmt, IntPtr.Zero);
    if (rc != 0) { sqlite3_close(db); return "{\"ok\":false,\"err\":\"prep\",\"id\":0}"; }
    string outJson = "{\"ok\":true,\"id\":0,\"aumid\":\"\",\"payload\":\"\"}";
    if (sqlite3_step(stmt) == 100) {
      long id = sqlite3_column_int64(stmt, 0);
      string payload = ColText(stmt, 1);
      if (payload.Length > 8000) payload = payload.Substring(0, 8000);
      string aumid = ColText(stmt, 2);
      outJson = "{\"ok\":true,\"id\":" + id + ",\"aumid\":\"" + Esc(aumid) + "\",\"payload\":\"" + Esc(payload) + "\"}";
    }
    sqlite3_finalize(stmt);
    sqlite3_close(db);
    return outJson;
  }
}
'@

try { Add-Type -TypeDefinition $cs -Language CSharp } catch { Write-Output '{"ok":false,"err":"compile","id":0}'; exit 0 }
try {
  Write-Output ([DiWpnNotify]::ReadLatest($db, $AfterId))
} finally {
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
