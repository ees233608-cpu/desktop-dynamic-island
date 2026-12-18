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

public static class AppMixerListHelper {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator {}
  [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDeviceEnumerator { int NotImpl1(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice); }
  [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IMMDevice { int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface); }
  [Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionManager2 { int NotImpl1(); int NotImpl2(); int GetSessionEnumerator(out IAudioSessionEnumerator SessionEnum); }
  [Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionEnumerator { int GetCount(out int SessionCount); int GetSession(int SessionCount, out IAudioSessionControl Session); }
  [Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionControl {}
  [Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IAudioSessionControl2 {
    int NotImpl1(); int NotImpl2(); int NotImpl3(); int NotImpl4(); int NotImpl5();
    int NotImpl6(); int NotImpl7(); int NotImpl8(); int NotImpl9();
    int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)] out string pRetVal);
    int GetProcessId(out uint pRetVal);
  }
  [Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface ISimpleAudioVolume {
    int SetMasterVolume(float fLevel, ref Guid EventContext);
    int GetMasterVolume(out float pfLevel);
    int SetMute(bool bMute, ref Guid EventContext);
    int GetMute(out bool pbMute);
  }

  public static List<object> ListSessions() {
    var result = new List<object>();
    var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    try {
      var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumerator());
      IMMDevice dev; enumerator.GetDefaultAudioEndpoint(0, 1, out dev);
      Guid iid = typeof(IAudioSessionManager2).GUID;
      object o; dev.Activate(ref iid, 23, IntPtr.Zero, out o);
      var mgr = (IAudioSessionManager2)o;
      IAudioSessionEnumerator sesEnum; mgr.GetSessionEnumerator(out sesEnum);
      int count; sesEnum.GetCount(out count);
      for (int i = 0; i < count; i++) {
        IAudioSessionControl ctl; sesEnum.GetSession(i, out ctl);
        var ctl2 = ctl as IAudioSessionControl2;
        var vol = ctl as ISimpleAudioVolume;
        if (ctl2 == null || vol == null) continue;
        uint pid; ctl2.GetProcessId(out pid);
        if (pid == 0) continue;
        try {
          var proc = Process.GetProcessById((int)pid);
          string pname = proc.ProcessName;
          if (string.IsNullOrEmpty(pname) || seen.Contains(pname)) continue;
          seen.Add(pname);
          float v; bool m;
          vol.GetMasterVolume(out v);
          vol.GetMute(out m);
          result.Add(new { name = pname, pid = (int)pid, volume = (int)Math.Round(v * 100), muted = m });
        } catch {}
      }
    } catch {}
    return result;
  }
}
"@
[AppMixerListHelper]::ListSessions() | ConvertTo-Json -Compress