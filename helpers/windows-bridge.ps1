# Windows Native Bridge for Dynamic Island
# Provides real-time SMTC media info + album art, media controls, CoreAudio master volume, and battery status.
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding  = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Windows.Forms

# Lightweight C# helper for CoreAudio Master Volume + Media Key fallback + Non-blocking Stdin Queue
Add-Type -TypeDefinition @"
using System;
using System.Collections.Concurrent;
using System.Runtime.InteropServices;
using System.Threading;

namespace DynamicIslandNative {
    public static class StdinReader {
        private static readonly ConcurrentQueue<string> _queue = new ConcurrentQueue<string>();
        private static volatile bool _eof = false;

        public static void Start() {
            var t = new Thread(() => {
                try {
                    string line;
                    while ((line = Console.In.ReadLine()) != null) {
                        _queue.Enqueue(line);
                    }
                } catch { }
                _eof = true;
            });
            t.IsBackground = true;
            t.Start();
        }

        public static string TryDequeue() {
            string val;
            return _queue.TryDequeue(out val) ? val : null;
        }

        public static bool IsEof() {
            return _eof;
        }
    }

    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioEndpointVolume {
        int RegisterControlChangeNotify(IntPtr pNotify);
        int UnregisterControlChangeNotify(IntPtr pNotify);
        int GetChannelCount(out uint pnChannelCount);
        int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
        int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
        int GetMasterVolumeLevel(out float pfLevelDB);
        int GetMasterVolumeLevelScalar(out float pfLevel);
        int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
        int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
        int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
        int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice {
        int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
        int OpenPropertyStore(int stgmAccess, out IPropertyStore ppProperties);
        int GetId([MarshalAs(UnmanagedType.LPWStr)] out string ppstrId);
    }

    [StructLayout(LayoutKind.Sequential)]
    struct PROPERTYKEY {
        public Guid fmtid;
        public uint pid;
    }

    [StructLayout(LayoutKind.Explicit)]
    struct PROPVARIANT {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(8)] public IntPtr pwszVal;
    }

    [Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore {
        int GetCount(out uint cProps);
        int GetAt(uint iProp, out PROPERTYKEY pkey);
        int GetValue(ref PROPERTYKEY key, out PROPVARIANT pv);
    }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator {
        int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
        int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    class MMDeviceEnumeratorComObject { }

    public static class AudioHelper {
        [DllImport("ole32.dll")]
        private static extern int PropVariantClear(ref PROPVARIANT pvar);

        private static void SafeRelease(object comObj) {
            if (comObj != null && Marshal.IsComObject(comObj)) {
                try { Marshal.ReleaseComObject(comObj); } catch { }
            }
        }

        private static IMMDevice GetDefaultDevice() {
            IMMDeviceEnumerator enumerator = null;
            try {
                enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
                IMMDevice speakers;
                enumerator.GetDefaultAudioEndpoint(0, 1, out speakers);
                return speakers;
            } catch {
                return null;
            } finally {
                SafeRelease(enumerator);
            }
        }

        private static IAudioEndpointVolume GetVolumeObject() {
            IMMDevice speakers = null;
            try {
                speakers = GetDefaultDevice();
                if (speakers == null) return null;
                Guid iid = typeof(IAudioEndpointVolume).GUID;
                object o;
                speakers.Activate(ref iid, 23, IntPtr.Zero, out o);
                return o as IAudioEndpointVolume;
            } catch {
                return null;
            } finally {
                SafeRelease(speakers);
            }
        }

        public static string GetDeviceFriendlyName() {
            IMMDevice speakers = null;
            IPropertyStore store = null;
            try {
                speakers = GetDefaultDevice();
                if (speakers == null) return "";
                if (speakers.OpenPropertyStore(0, out store) != 0 || store == null) return "";
                var key = new PROPERTYKEY { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 };
                PROPVARIANT pv;
                if (store.GetValue(ref key, out pv) == 0) {
                    string name = (pv.vt == 31 && pv.pwszVal != IntPtr.Zero) ? Marshal.PtrToStringUni(pv.pwszVal) : "";
                    PropVariantClear(ref pv);
                    return name ?? "";
                }
            } catch { } finally {
                SafeRelease(store);
                SafeRelease(speakers);
            }
            return "";
        }

        public static int GetVolume() {
            IAudioEndpointVolume vol = null;
            try {
                vol = GetVolumeObject();
                if (vol == null) return -1;
                float level = 0;
                vol.GetMasterVolumeLevelScalar(out level);
                return (int)Math.Round(level * 100.0f);
            } catch {
                return -1;
            } finally {
                SafeRelease(vol);
            }
        }

        public static bool GetMute() {
            IAudioEndpointVolume vol = null;
            try {
                vol = GetVolumeObject();
                if (vol == null) return false;
                bool muted = false;
                vol.GetMute(out muted);
                return muted;
            } catch {
                return false;
            } finally {
                SafeRelease(vol);
            }
        }

        public static void SetVolume(int percent) {
            IAudioEndpointVolume vol = null;
            try {
                vol = GetVolumeObject();
                if (vol == null) return;
                float scalar = Math.Max(0.0f, Math.Min(1.0f, percent / 100.0f));
                Guid ctx = Guid.Empty;
                vol.SetMasterVolumeLevelScalar(scalar, ref ctx);
                if (percent > 0) vol.SetMute(false, ref ctx);
            } catch { } finally {
                SafeRelease(vol);
            }
        }

        public static void ToggleMute() {
            IAudioEndpointVolume vol = null;
            try {
                vol = GetVolumeObject();
                if (vol == null) return;
                bool muted = false;
                vol.GetMute(out muted);
                Guid ctx = Guid.Empty;
                vol.SetMute(!muted, ref ctx);
            } catch { } finally {
                SafeRelease(vol);
            }
        }

        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

        public static void SendMediaKey(byte vk) {
            keybd_event(vk, 0, 0, UIntPtr.Zero);
            keybd_event(vk, 0, 2, UIntPtr.Zero);
        }
    }

    public static class BrightnessHelper {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
        public struct PHYSICAL_MONITOR {
            public IntPtr hPhysicalMonitor;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
            public string szPhysicalMonitorDescription;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT { public int Left, Top, Right, Bottom; }

        public delegate bool MonitorEnumProc(IntPtr hMonitor, IntPtr hdcMonitor, ref RECT lprcMonitor, IntPtr dwData);

        [DllImport("user32.dll")]
        public static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr lprcClip, MonitorEnumProc lpfnEnum, IntPtr dwData);

        [DllImport("dxva2.dll", SetLastError = true)]
        public static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr hMonitor, out uint pdwNumberOfPhysicalMonitors);

        [DllImport("dxva2.dll", SetLastError = true)]
        public static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr hMonitor, uint dwPhysicalMonitorArraySize, [Out] PHYSICAL_MONITOR[] pPhysicalMonitorArray);

        [DllImport("dxva2.dll", SetLastError = true)]
        public static extern bool GetMonitorBrightness(IntPtr hMonitor, out uint pdwMinimumBrightness, out uint pdwCurrentBrightness, out uint pdwMaximumBrightness);

        [DllImport("dxva2.dll", SetLastError = true)]
        public static extern bool SetMonitorBrightness(IntPtr hMonitor, uint dwNewBrightness);

        [DllImport("dxva2.dll", SetLastError = true)]
        public static extern bool DestroyPhysicalMonitors(uint dwPhysicalMonitorArraySize, PHYSICAL_MONITOR[] pPhysicalMonitorArray);

        public static int GetDDCCIBrightness() {
            int result = -1;
            try {
                EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hMon, IntPtr hdc, ref RECT r, IntPtr data) => {
                    if (result >= 0) return false;
                    uint count = 0;
                    if (GetNumberOfPhysicalMonitorsFromHMONITOR(hMon, out count) && count > 0) {
                        var arr = new PHYSICAL_MONITOR[count];
                        if (GetPhysicalMonitorsFromHMONITOR(hMon, count, arr)) {
                            for (uint i = 0; i < count; i++) {
                                uint min = 0, cur = 0, max = 100;
                                if (GetMonitorBrightness(arr[i].hPhysicalMonitor, out min, out cur, out max)) {
                                    if (max > min) {
                                        result = (int)Math.Round(((cur - min) * 100.0) / (max - min));
                                    } else {
                                        result = (int)cur;
                                    }
                                    break;
                                }
                            }
                            DestroyPhysicalMonitors(count, arr);
                        }
                    }
                    return result < 0;
                }, IntPtr.Zero);
            } catch { }
            return result;
        }

        public static bool SetDDCCIBrightness(int percent) {
            int clamped = Math.Max(0, Math.Min(100, percent));
            bool anyOk = false;
            try {
                EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr hMon, IntPtr hdc, ref RECT r, IntPtr data) => {
                    uint count = 0;
                    if (GetNumberOfPhysicalMonitorsFromHMONITOR(hMon, out count) && count > 0) {
                        var arr = new PHYSICAL_MONITOR[count];
                        if (GetPhysicalMonitorsFromHMONITOR(hMon, count, arr)) {
                            for (uint i = 0; i < count; i++) {
                                uint min = 0, cur = 0, max = 100;
                                uint target = (uint)clamped;
                                if (GetMonitorBrightness(arr[i].hPhysicalMonitor, out min, out cur, out max) && max > min) {
                                    target = (uint)Math.Round(min + (clamped / 100.0) * (max - min));
                                }
                                if (SetMonitorBrightness(arr[i].hPhysicalMonitor, target)) {
                                    anyOk = true;
                                }
                            }
                            DestroyPhysicalMonitors(count, arr);
                        }
                    }
                    return true;
                }, IntPtr.Zero);
            } catch { }
            return anyOk;
        }
    }

    public static class WarmthHelper {
        [StructLayout(LayoutKind.Sequential)]
        public struct RAMP {
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 256)] public ushort[] Red;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 256)] public ushort[] Green;
            [MarshalAs(UnmanagedType.ByValArray, SizeConst = 256)] public ushort[] Blue;
        }

        [DllImport("user32.dll")]
        private static extern IntPtr GetDC(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

        [DllImport("gdi32.dll")]
        private static extern bool SetDeviceGammaRamp(IntPtr hDC, ref RAMP lpRamp);

        public static bool SetWarmth(int percent) {
            int p = Math.Max(0, Math.Min(100, percent));
            double ratio = p / 100.0;
            // Smooth warm amber eye-care curve: keeps red crisp, gently lowers green & blue
            double rMul = 1.0;
            double gMul = 1.0 - (0.18 * ratio);
            double bMul = 1.0 - (0.44 * ratio);

            RAMP ramp = new RAMP {
                Red   = new ushort[256],
                Green = new ushort[256],
                Blue  = new ushort[256]
            };

            for (int i = 0; i < 256; i++) {
                int baseVal = i * 256;
                ramp.Red[i]   = (ushort)Math.Min(65535, Math.Round(baseVal * rMul));
                ramp.Green[i] = (ushort)Math.Min(65535, Math.Round(baseVal * gMul));
                ramp.Blue[i]  = (ushort)Math.Min(65535, Math.Round(baseVal * bMul));
            }

            IntPtr dc = GetDC(IntPtr.Zero);
            if (dc == IntPtr.Zero) return false;
            try {
                return SetDeviceGammaRamp(dc, ref ramp);
            } catch {
                return false;
            } finally {
                ReleaseDC(IntPtr.Zero, dc);
            }
        }
    }

    public static class SystemEventHelper {
        [StructLayout(LayoutKind.Sequential)]
        public struct RECT { public int Left, Top, Right, Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        public struct MONITORINFO {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public uint dwFlags;
        }

        [DllImport("shell32.dll")]
        private static extern int SHQueryUserNotificationState(out int pquns);

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        private static extern bool IsZoomed(IntPtr hWnd);

        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);

        [DllImport("user32.dll")]
        private static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern int GetClassName(IntPtr hWnd, System.Text.StringBuilder lpClassName, int nMaxCount);

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        private static extern bool QueryFullProcessImageNameW(IntPtr hProcess, uint dwFlags, System.Text.StringBuilder lpExeName, ref uint lpdwSize);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool CloseHandle(IntPtr hObject);

        private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

        // 截图类进程：它们画框/标注时的全屏无边框覆盖层会让 SHQueryUserNotificationState
        // 返回 QUNS_BUSY(2)，从而被误判成「全屏应用」把灵动岛隐藏，截图一结束又恢复显示，
        // 表现就是「截图后先隐藏再跳出来」。前台是这些进程时直接不算全屏。
        private static readonly string[] ShotToolProcs = new string[] {
            "snipaste", "pixpin", "sharex", "picpick", "fscapture", "faststone", "greenshot",
            "snippingtool", "screensketch", "screenclippinghost", "lightshot", "monosnap", "snipdo", "sniptool",
            "qq", "qqnt", "tim", "wechat", "weixin", "wechatappex", "wxwork", "dingtalk", "feishu", "lark"
        };

        private static bool IsShotToolPid(uint pid) {
            if (pid == 0) return false;
            IntPtr h = IntPtr.Zero;
            try {
                h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
                if (h == IntPtr.Zero) return false;
                var sb = new System.Text.StringBuilder(512);
                uint size = 512;
                if (!QueryFullProcessImageNameW(h, 0, sb, ref size)) return false;
                string full = sb.ToString();
                int idx = full.LastIndexOf('\\');
                string file = idx >= 0 ? full.Substring(idx + 1) : full;
                int dot = file.LastIndexOf('.');
                string name = (dot > 0 ? file.Substring(0, dot) : file).ToLowerInvariant();
                foreach (var s in ShotToolProcs) {
                    if (name == s || name.StartsWith(s + ".")) return true;
                }
                return false;
            } catch {
                return false;
            } finally {
                if (h != IntPtr.Zero) { try { CloseHandle(h); } catch { } }
            }
        }

        public static bool IsForegroundFullscreen(uint ignorePid) {
            try {
                // 1. Query official Windows Shell notification state first:
                //    2 = QUNS_BUSY (F11 video / PPT slideshow / true borderless fullscreen)
                //    3 = QUNS_RUNNING_D3D_FULL_SCREEN (exclusive Direct3D game)
                //    4 = QUNS_PRESENTATION_MODE (presentation mode)
                //    5 = QUNS_ACCEPTS_NOTIFICATIONS (normal desktop & maximized work apps)
                int quns = 5;
                int hr = SHQueryUserNotificationState(out quns);
                if (hr != 0) return false;
                if (quns == 3 || quns == 4) return true;
                if (quns != 2) return false;

                // 2. For QUNS_BUSY (2), verify the foreground window is genuinely fullscreen
                //    and NOT a normal maximized desktop/Electron/AI app or desktop shell
                IntPtr fg = GetForegroundWindow();
                if (fg == IntPtr.Zero || !IsWindowVisible(fg)) return false;

                uint pid = 0;
                GetWindowThreadProcessId(fg, out pid);
                if (ignorePid > 0 && pid == ignorePid) return false;
                // 截图工具的画框/标注覆盖层不算全屏（否则截图时会先隐藏再跳出来）
                if (IsShotToolPid(pid)) return false;

                var sb = new System.Text.StringBuilder(128);
                GetClassName(fg, sb, sb.Capacity);
                string cls = sb.ToString();
                if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd" || cls == "Windows.UI.Core.CoreWindow") {
                    return false;
                }

                // A normal maximized window (IsZoomed == true) is NOT true fullscreen!
                if (IsZoomed(fg)) return false;

                RECT r;
                if (!GetWindowRect(fg, out r)) return false;
                IntPtr hMon = MonitorFromWindow(fg, 2);
                if (hMon == IntPtr.Zero) return false;

                MONITORINFO mi = new MONITORINFO();
                mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
                if (!GetMonitorInfo(hMon, ref mi)) return false;

                return (r.Left <= mi.rcMonitor.Left &&
                        r.Top <= mi.rcMonitor.Top &&
                        r.Right >= mi.rcMonitor.Right &&
                        r.Bottom >= mi.rcMonitor.Bottom);
            } catch {
                return false;
            }
        }
    }
}
"@

# WinRT Await helpers
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function Await-WinRT($WinRtTask, $ResultType, [int]$TimeoutMs = 1500) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait($TimeoutMs) | Out-Null
    if ($netTask.IsCompleted -and -not $netTask.IsFaulted) {
        return $netTask.Result
    }
    return $null
}

# Load WinRT types
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType=WindowsRuntime] | Out-Null

$script:mgr = $null
try {
    $script:mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
} catch { }

$script:lastTrackKey       = ""
$script:cachedThumb        = ""
$script:thumbSentForKey    = ""
$script:cachedBrightness   = -1
$script:lastBrightPoll     = [DateTime]::MinValue
$script:wmiBrightChecked   = $false
$script:wmiBrightAvailable = $false
$script:warmthApplied      = 0
$script:prevNetRx          = -1L
$script:prevNetTx          = -1L
$script:prevNetAt          = [DateTime]::MinValue
$script:ignorePid          = 0

function Get-NetworkSpeed() {
    $rxBps = 0
    $txBps = 0
    try {
        $totalRx = 0L
        $totalTx = 0L
        foreach ($ni in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
            if ($ni.OperationalStatus -ne [System.Net.NetworkInformation.OperationalStatus]::Up) { continue }
            $t = $ni.NetworkInterfaceType
            if ($t -eq [System.Net.NetworkInformation.NetworkInterfaceType]::Loopback -or
                $t -eq [System.Net.NetworkInformation.NetworkInterfaceType]::Tunnel) { continue }
            $stats = $ni.GetIPv4Statistics()
            $totalRx += $stats.BytesReceived
            $totalTx += $stats.BytesSent
        }
        $now = [DateTime]::UtcNow
        if ($script:prevNetRx -ge 0 -and $script:prevNetAt -ne [DateTime]::MinValue) {
            $dt = ($now - $script:prevNetAt).TotalSeconds
            if ($dt -gt 0.2) {
                $dRx = $totalRx - $script:prevNetRx
                $dTx = $totalTx - $script:prevNetTx
                if ($dRx -ge 0) { $rxBps = [long][Math]::Round($dRx / $dt) }
                if ($dTx -ge 0) { $txBps = [long][Math]::Round($dTx / $dt) }
            }
        }
        $script:prevNetRx = $totalRx
        $script:prevNetTx = $totalTx
        $script:prevNetAt = $now
    } catch { }
    return @{ rxBps = $rxBps; txBps = $txBps }
}

function Get-RemovableDrives() {
    $list = @()
    try {
        foreach ($d in [System.IO.DriveInfo]::GetDrives()) {
            if ($d.DriveType -eq [System.IO.DriveType]::Removable -and $d.IsReady) {
                $lbl = if ([string]::IsNullOrWhiteSpace($d.VolumeLabel)) { "可移动磁盘" } else { $d.VolumeLabel }
                $list += "$($d.Name.TrimEnd('\')) ($lbl)"
            }
        }
    } catch { }
    return $list
}

function Get-ScreenBrightness() {
    # DDC/CI / WMI query is relatively slow (~20ms), so cache for 4 seconds unless explicitly set
    $now = [DateTime]::UtcNow
    if ($script:cachedBrightness -ge 0 -and ($now - $script:lastBrightPoll).TotalSeconds -lt 4) {
        return $script:cachedBrightness
    }
    $script:lastBrightPoll = $now

    # Probe WMI laptop brightness only once on startup; skip on desktop PCs to save CPU
    if (-not $script:wmiBrightChecked -or $script:wmiBrightAvailable) {
        try {
            $wmi = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction SilentlyContinue | Select-Object -First 1
            $script:wmiBrightChecked = $true
            if ($null -ne $wmi -and $null -ne $wmi.CurrentBrightness) {
                $script:wmiBrightAvailable = $true
                $script:cachedBrightness = [int]$wmi.CurrentBrightness
                return $script:cachedBrightness
            }
            $script:wmiBrightAvailable = $false
        } catch {
            $script:wmiBrightChecked = $true
            $script:wmiBrightAvailable = $false
        }
    }

    try {
        $ddc = [DynamicIslandNative.BrightnessHelper]::GetDDCCIBrightness()
        if ($ddc -ge 0) {
            $script:cachedBrightness = $ddc
            return $script:cachedBrightness
        }
    } catch { }

    return $script:cachedBrightness
}

function Set-ScreenBrightness([int]$val) {
    $clamped = [Math]::Max(0, [Math]::Min(100, $val))
    $done = $false
    try {
        $wmiMethod = Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -ne $wmiMethod) {
            Invoke-CimMethod -InputObject $wmiMethod -MethodName WmiSetBrightness -Arguments @{ Timeout = 1; Brightness = [byte]$clamped } -ErrorAction SilentlyContinue | Out-Null
            $done = $true
        }
    } catch { }

    if (-not $done) {
        try {
            $done = [DynamicIslandNative.BrightnessHelper]::SetDDCCIBrightness($clamped)
        } catch { }
    }

    if ($done) {
        $script:cachedBrightness = $clamped
        $script:lastBrightPoll = [DateTime]::UtcNow
    }
}

function Get-ThumbnailBase64($thumbRef) {
    if ($null -eq $thumbRef) { return "" }
    try {
        $stream = Await-WinRT ($thumbRef.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
        if ($null -eq $stream) { return "" }
        $size = [uint32]$stream.Size
        if ($size -eq 0 -or $size -gt 2097152) {
            $stream.Dispose()
            return ""
        }
        $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
        $loaded = Await-WinRT ($reader.LoadAsync($size)) ([uint32])
        $bytes = New-Object byte[] $loaded
        $reader.ReadBytes($bytes)
        $contentType = $stream.ContentType
        if ([string]::IsNullOrEmpty($contentType)) { $contentType = "image/jpeg" }
        $reader.Dispose()
        $stream.Dispose()
        return "data:$contentType;base64," + [Convert]::ToBase64String($bytes)
    } catch {
        return ""
    }
}

Add-Type -TypeDefinition @"
using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace DynamicIslandNative {
    public static class WindowToolHelper {
        private static IntPtr _lastForeignHwnd = IntPtr.Zero;
        private static string _lastForeignTitle = "";
        private static IntPtr _pinnedHwnd = IntPtr.Zero;

        [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int maxCount);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int maxCount);
        [DllImport("user32.dll")] private static extern bool IsWindow(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll")] private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
        [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")] private static extern int GetWindowLong(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll")] private static extern short GetKeyState(int nVirtKey);
        [DllImport("user32.dll")] public static extern bool LockWorkStation();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string title);
        [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
        [DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")] private static extern bool EnumChildWindows(IntPtr hWndParent, EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr hWnd, out System.Drawing.Rectangle lpRect);
        [DllImport("user32.dll")] private static extern bool RegisterShellHookWindow(IntPtr hWnd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern uint RegisterWindowMessage(string lpString);
        [DllImport("user32.dll", SetLastError = true)] private static extern IntPtr RegisterDeviceNotification(IntPtr hRecipient, IntPtr NotificationFilter, int Flags);
        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        // 读取进程名专用：PROCESS_QUERY_LIMITED_INFORMATION (0x1000)。
        // .NET 的 Process.GetProcessById().ProcessName 内部需要 PROCESS_QUERY_INFORMATION|
        // PROCESS_VM_READ，对「以管理员身份运行」的截图工具（如 Snipaste as_admin=true）
        // 会抛 Win32Exception，进程名变成空字符串导致检测彻底失效。
        // QueryFullProcessImageNameW 只需 0x1000，提权进程同样可读。
        [DllImport("kernel32.dll", SetLastError = true)] private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);
        [DllImport("kernel32.dll", SetLastError = true)] private static extern bool CloseHandle(IntPtr hObject);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] private static extern bool QueryFullProcessImageNameW(IntPtr hProcess, uint dwFlags, StringBuilder lpExeName, ref uint lpdwSize);
        private const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;

        [StructLayout(LayoutKind.Sequential)]
        private struct DEV_BROADCAST_DEVICEINTERFACE {
            public int dbcc_size;
            public int dbcc_devicetype;
            public int dbcc_reserved;
            public Guid dbcc_classguid;
            public short dbcc_name;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct WINRECT { public int Left, Top, Right, Bottom; }
        [DllImport("user32.dll", EntryPoint = "GetWindowRect")] private static extern bool GetWinRectRaw(IntPtr hWnd, out WINRECT lpRect);

        private static volatile int _flashSeq = 0;
        private static volatile string _lastFlashApp = "";
        private static volatile int _usbSeq = 0;
        private static volatile string _lastUsbEvent = "";
        private static long _lastUsbTick = 0;
        private static bool _shellHookStarted = false;

        private class ShellHookForm : Form {
            private uint _shellMsg;
            protected override void OnHandleCreated(EventArgs e) {
                base.OnHandleCreated(e);
                _shellMsg = RegisterWindowMessage("SHELLHOOK");
                RegisterShellHookWindow(this.Handle);
                // Register for native USB & HID (wireless mouse/keyboard receiver) plug/unplug events
                try {
                    Guid[] guids = new Guid[] {
                        new Guid("A5DCBF10-6530-11D2-901F-00C04FB951ED"), // USB Device
                        new Guid("4D1E55B2-F16F-11CF-88CB-001111000030")  // HID (Mouse / Keyboard)
                    };
                    foreach (var g in guids) {
                        var dbi = new DEV_BROADCAST_DEVICEINTERFACE {
                            dbcc_size = Marshal.SizeOf(typeof(DEV_BROADCAST_DEVICEINTERFACE)),
                            dbcc_devicetype = 5, // DBT_DEVTYP_DEVICEINTERFACE
                            dbcc_classguid = g
                        };
                        IntPtr ptr = Marshal.AllocHGlobal(dbi.dbcc_size);
                        try {
                            Marshal.StructureToPtr(dbi, ptr, false);
                            RegisterDeviceNotification(this.Handle, ptr, 0);
                        } finally {
                            Marshal.FreeHGlobal(ptr);
                        }
                    }
                } catch { }
            }
            protected override void WndProc(ref Message m) {
                // WM_DEVICECHANGE (0x0219): instant USB / wireless mouse & keyboard plug/unplug
                if (m.Msg == 0x0219) {
                    int ev = m.WParam.ToInt32();
                    if (ev == 0x8000 || ev == 0x8004) {
                        long nowTick = Environment.TickCount;
                        if (nowTick - _lastUsbTick > 1500 || nowTick < _lastUsbTick) {
                            _lastUsbTick = nowTick;
                            _lastUsbEvent = (ev == 0x8000) ? "in" : "out";
                            _usbSeq++;
                        }
                    }
                }
                if (_shellMsg != 0 && (uint)m.Msg == _shellMsg) {
                    int code = m.WParam.ToInt32();
                    // HSHELL_FLASH (0x8006) — exact Windows taskbar orange flash event!
                    if (code == 0x8006 && m.LParam != IntPtr.Zero) {
                        try {
                            uint pid = 0;
                            GetWindowThreadProcessId(m.LParam, out pid);
                            string pName = GetProcNameByPid(pid);
                            var sb = new StringBuilder(128);
                            GetWindowText(m.LParam, sb, sb.Capacity);
                            string title = sb.ToString().Trim();
                            string friendly = title;
                            if (pName.Equals("Weixin", StringComparison.OrdinalIgnoreCase) || pName.Equals("WeChat", StringComparison.OrdinalIgnoreCase)) friendly = "微信";
                            else if (pName.Equals("QQ", StringComparison.OrdinalIgnoreCase)) friendly = "QQ";
                            else if (pName.Equals("Feishu", StringComparison.OrdinalIgnoreCase)) friendly = "飞书";
                            else if (pName.Equals("DingTalk", StringComparison.OrdinalIgnoreCase)) friendly = "钉钉";
                            else if (pName.Equals("WXWork", StringComparison.OrdinalIgnoreCase)) friendly = "企业微信";
                            if (string.IsNullOrEmpty(friendly)) friendly = pName;
                            if (!string.IsNullOrEmpty(friendly)) {
                                _lastFlashApp = friendly;
                                _flashSeq++;
                            }
                        } catch { }
                    }
                }
                base.WndProc(ref m);
            }
        }

        public static void StartShellFlashHook() {
            if (_shellHookStarted) return;
            _shellHookStarted = true;
            var t = new System.Threading.Thread(() => {
                try {
                    var f = new ShellHookForm();
                    f.ShowInTaskbar = false;
                    f.FormBorderStyle = FormBorderStyle.None;
                    f.Opacity = 0;
                    f.Size = new System.Drawing.Size(1, 1);
                    f.Location = new System.Drawing.Point(-32000, -32000);
                    var _ = f.Handle;
                    Application.Run();
                } catch { }
            });
            t.SetApartmentState(System.Threading.ApartmentState.STA);
            t.IsBackground = true;
            t.Start();
        }

        private static bool _trayBlinkStarted = false;
        private static IntPtr FindTrayToolbarHwnd() {
            IntPtr tb = FindWindow("Shell_TrayWnd", null);
            if (tb == IntPtr.Zero) return IntPtr.Zero;
            IntPtr found = IntPtr.Zero;
            EnumChildWindows(tb, (h, l) => {
                if (!IsWindowVisible(h)) return true;
                var sb = new StringBuilder(64);
                GetClassName(h, sb, sb.Capacity);
                if (sb.ToString() == "SysPager") {
                    IntPtr child = FindWindowEx(h, IntPtr.Zero, "ToolbarWindow32", null);
                    if (child != IntPtr.Zero && IsWindowVisible(child)) {
                        found = child;
                        return false;
                    }
                }
                return true;
            }, IntPtr.Zero);
            return found;
        }

        // 托盘像素闪烁检测默认关闭：只有用户在 设置→通知 打开该通道后才真正抓屏。
        private static volatile bool _trayBlinkEnabled = false;
        public static void SetTrayBlinkWatcher(bool enabled) { _trayBlinkEnabled = enabled; }

        public static void StartTrayBlinkWatcher() {
            if (_trayBlinkStarted) return;
            _trayBlinkStarted = true;
            var t = new System.Threading.Thread(() => {
                IntPtr trayHwnd = IntPtr.Zero;
                long[] prev1 = null;
                long[] prev2 = null;
                long lastAlertTick = 0;
                while (true) {
                    if (!_trayBlinkEnabled) {
                        System.Threading.Thread.Sleep(500);
                        continue;
                    }
                    try {
                        System.Threading.Thread.Sleep(360);
                        if (trayHwnd == IntPtr.Zero || !IsWindow(trayHwnd) || !IsWindowVisible(trayHwnd)) {
                            trayHwnd = FindTrayToolbarHwnd();
                            prev1 = null; prev2 = null;
                            if (trayHwnd == IntPtr.Zero) continue;
                        }
                        WINRECT r;
                        if (!GetWinRectRaw(trayHwnd, out r)) continue;
                        int w = r.Right - r.Left;
                        int h = r.Bottom - r.Top;
                        if (w < 24 || h < 16 || w > 900 || h > 100) continue;

                        // Ignore while mouse cursor hovers over the tray strip to prevent hover-highlight false triggers
                        var cur = Cursor.Position;
                        if (cur.X >= r.Left - 4 && cur.X <= r.Right + 4 && cur.Y >= r.Top - 4 && cur.Y <= r.Bottom + 4) {
                            prev1 = null; prev2 = null;
                            continue;
                        }

                        int slotW = 24;
                        int slots = w / slotW;
                        if (slots <= 0) continue;
                        long[] curr = new long[slots];
                        using (var bmp = new System.Drawing.Bitmap(w, h, System.Drawing.Imaging.PixelFormat.Format24bppRgb)) {
                            using (var g = System.Drawing.Graphics.FromImage(bmp)) {
                                g.CopyFromScreen(r.Left, r.Top, 0, 0, new System.Drawing.Size(w, h));
                            }
                            int midY = h / 2;
                            int y0 = Math.Max(0, midY - 5);
                            int y1 = midY;
                            int y2 = Math.Min(h - 1, midY + 5);
                            for (int i = 0; i < slots; i++) {
                                int bx = i * slotW;
                                long hash = 17;
                                int[] xs = new int[] { bx + 6, bx + 12, bx + 18 };
                                int[] ys = new int[] { y0, y1, y2 };
                                for (int xi = 0; xi < 3; xi++) {
                                    int px = Math.Min(w - 1, xs[xi]);
                                    for (int yi = 0; yi < 3; yi++) {
                                        var c = bmp.GetPixel(px, ys[yi]);
                                        // Quantize slightly (/8) to ignore minor subpixel/DWM noise
                                        hash = hash * 31 + ((c.R >> 3) << 10 | (c.G >> 3) << 5 | (c.B >> 3));
                                    }
                                }
                                curr[i] = hash;
                            }
                        }

                        if (prev1 != null && prev2 != null && prev1.Length == slots && prev2.Length == slots) {
                            int blinkingSlots = 0;
                            for (int i = 0; i < slots; i++) {
                                // Exact A -> B -> A alternation = real tray icon blink!
                                if (curr[i] == prev2[i] && curr[i] != prev1[i]) {
                                    blinkingSlots++;
                                }
                            }
                            long nowTick = Environment.TickCount;
                            if (blinkingSlots >= 1 && blinkingSlots <= 3 && (nowTick - lastAlertTick > 6000 || nowTick < lastAlertTick)) {
                                lastAlertTick = nowTick;
                                _lastFlashApp = "系统托盘消息";
                                _flashSeq++;
                            }
                        }
                        prev2 = prev1;
                        prev1 = curr;
                    } catch {
                        prev1 = null; prev2 = null;
                    }
                }
            });
            t.IsBackground = true;
            t.Start();
        }

        public static int GetFlashSeq() { return _flashSeq; }
        public static string GetLastFlashApp() { return _lastFlashApp; }
        public static int GetUsbSeq() { return _usbSeq; }
        public static string GetLastUsbEvent() { return _lastUsbEvent; }

        private static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        private static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);
        private const uint SWP_NOMOVE = 0x0002;
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const int GWL_STYLE = -16;
        private const int GWL_EXSTYLE = -20;
        private const int WS_EX_TOPMOST = 0x0008;
        private const int WS_EX_TOOLWINDOW = 0x00000080;
        private const int WS_CAPTION = 0x00C00000;
        private const int WS_THICKFRAME = 0x00040000;

        public static bool IsCapsLockOn() {
            return (GetKeyState(0x14) & 1) != 0;
        }

        // ---- 截图工具检测 ----------------------------------------------------
        // 第三方截图工具（微信/QQ/Snipaste/ShareX/系统截图等）在画框、标注时会盖一层
        // 置顶的选区窗口。灵动岛自身是 screen-saver 层级，会浮到截图层之上挡住标注，
        // 所以需要检测到"正在截图"时临时隐藏自己。
        private static readonly string[] ShotProcs = new string[] {
            "snipaste", "pixpin", "sharex", "picpick", "fscapture", "faststone", "greenshot",
            "snippingtool", "screensketch", "screenclippinghost", "lightshot", "monosnap", "snipdo", "sniptool",
            "qq", "qqnt", "tim", "wechat", "weixin", "wechatappex", "wxwork", "dingtalk", "feishu", "lark"
        };
        // 纯截图工具（平时没有任何置顶窗口，一旦出现置顶小窗就一定是正在截图）。
        // 聊天类软件（QQ/微信等）会被误判，所以只对这一组启用「置顶小窗」判据。
        private static readonly string[] PureShotProcs = new string[] {
            "snipaste", "pixpin", "sharex", "picpick", "fscapture", "faststone", "greenshot",
            "snippingtool", "screensketch", "screenclippinghost", "lightshot", "monosnap", "snipdo", "sniptool"
        };
        private static readonly string[] ShotKeywords = new string[] {
            "截图", "截屏", "屏幕截图", "区域截图", "截图工具", "标注",
            "screenshot", "screen shot", "snip", "capture", "region capture"
        };

        private static bool IsShotProc(string pname) {
            if (string.IsNullOrEmpty(pname)) return false;
            string p = pname.ToLowerInvariant();
            foreach (var s in ShotProcs) {
                if (p == s || p.StartsWith(s + ".")) return true;
            }
            return false;
        }

        private static bool IsPureShotProc(string pname) {
            if (string.IsNullOrEmpty(pname)) return false;
            string p = pname.ToLowerInvariant();
            foreach (var s in PureShotProcs) {
                if (p == s || p.StartsWith(s + ".")) return true;
            }
            return false;
        }

        private static bool HasShotKeyword(string text) {
            if (string.IsNullOrEmpty(text)) return false;
            string t = text.ToLowerInvariant();
            foreach (var k in ShotKeywords) {
                if (t.Contains(k)) return true;
            }
            return false;
        }

        // 取进程名（不含扩展名）。对提权进程同样有效，不会抛异常。
        private static string GetProcNameByPid(uint pid) {
            if (pid == 0) return "";
            IntPtr h = IntPtr.Zero;
            try {
                h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
                if (h == IntPtr.Zero) return "";
                var sb = new StringBuilder(512);
                uint size = 512;
                if (!QueryFullProcessImageNameW(h, 0, sb, ref size)) return "";
                string full = sb.ToString();
                int idx = full.LastIndexOf('\\');
                string file = idx >= 0 ? full.Substring(idx + 1) : full;
                int dot = file.LastIndexOf('.');
                return dot > 0 ? file.Substring(0, dot) : file;
            } catch {
                return "";
            } finally {
                if (h != IntPtr.Zero) { try { CloseHandle(h); } catch { } }
            }
        }

        private static volatile bool _shotActive = false;
        private static bool _shotWatcherStarted = false;
        private static int _shotMissStreak = 0;

        // 截图结束需要「连续多次未命中」才判定（防抖）：截图工具结束时可能反复创建/销毁
        // 选区层、预览小窗，一次未命中就判定结束会让置顶状态来回跳。
        // 命中（开始截图）仍然立即生效，保证画框时第一时间取消置顶。
        private const int SHOT_MISS_CONFIRM = 2;

        // 后台线程轮询，主循环只读标志位；120ms 在集显笔记本上偏重，改成 200ms 并保留 2 次确认防抖
        public static void StartScreenshotWatcher() {
            if (_shotWatcherStarted) return;
            _shotWatcherStarted = true;
            var t = new System.Threading.Thread(() => {
                while (true) {
                    bool hit = false;
                    try {
                        System.Threading.Thread.Sleep(200);
                        hit = HasScreenshotOverlay();
                    } catch {
                        hit = false;
                    }

                    if (hit) {
                        _shotMissStreak = 0;
                        _shotActive = true;
                    } else if (_shotActive) {
                        _shotMissStreak++;
                        if (_shotMissStreak >= SHOT_MISS_CONFIRM) {
                            _shotActive = false;
                            _shotMissStreak = 0;
                        }
                    }
                }
            });
            t.IsBackground = true;
            t.Start();
        }

        public static bool IsScreenshotActive() { return _shotActive; }

        public static bool HasScreenshotOverlay() {
            bool hit = false;
            try {
                EnumWindows((h, l) => {
                    try {
                        if (h == IntPtr.Zero || !IsWindow(h) || !IsWindowVisible(h) || IsIconic(h)) return true;
                        uint pid = 0;
                        GetWindowThreadProcessId(h, out pid);
                        string pname = GetProcNameByPid(pid);

                        var cls = new StringBuilder(128);
                        GetClassName(h, cls, cls.Capacity);
                        var sb = new StringBuilder(256);
                        GetWindowText(h, sb, sb.Capacity);
                        string title = sb.ToString().Trim();

                        // 1) 标题里直接带"截图/截屏/Snip"等字样，且来自截图类进程
                        if (IsShotProc(pname) && HasShotKeyword(title)) { hit = true; return false; }

                        // 2) 截图工具的选区层：置顶 + 覆盖大面积屏幕 + 无标题栏
                        //    （普通聊天窗口有标题栏且一般不置顶，避免误判）
                        if (IsShotProc(pname)) {
                            int ex = GetWindowLong(h, GWL_EXSTYLE);
                            int st = GetWindowLong(h, GWL_STYLE);
                            if ((ex & WS_EX_TOPMOST) != 0 && (st & WS_CAPTION) == 0) {
                                WINRECT r;
                                if (GetWinRectRaw(h, out r)) {
                                    int w = r.Right - r.Left;
                                    int hh = r.Bottom - r.Top;
                                    var scr = Screen.PrimaryScreen.Bounds;
                                    if (w >= scr.Width * 0.6 && hh >= scr.Height * 0.6) { hit = true; return false; }
                                }
                            }

                            // 3) 纯截图工具的「标注工具栏 / 尺寸提示」小窗：
                            //    Snipaste 等在画框和标注阶段会额外弹出置顶小窗（尺寸提示、工具条），
                            //    这类窗口不覆盖大面积屏幕，条件 2 抓不到，但同样说明正在截图。
                            //    仅对纯截图工具启用——聊天软件（QQ/微信）的置顶小窗会造成误判。
                            if (IsPureShotProc(pname) && (ex & WS_EX_TOPMOST) != 0) {
                                WINRECT r2;
                                if (GetWinRectRaw(h, out r2)) {
                                    int w2 = r2.Right - r2.Left;
                                    int hh2 = r2.Bottom - r2.Top;
                                    var scr2 = Screen.PrimaryScreen.Bounds;
                                    bool small = w2 < scr2.Width * 0.6 || hh2 < scr2.Height * 0.6;
                                    if (small && w2 > 16 && hh2 > 16) { hit = true; return false; }
                                }
                            }
                        }
                    } catch { }
                    return true;
                }, IntPtr.Zero);
            } catch { }
            return hit;
        }

        private static bool IsNormalAppWindow(IntPtr hWnd, uint ignorePid, out string title) {
            title = "";
            if (hWnd == IntPtr.Zero || !IsWindow(hWnd) || !IsWindowVisible(hWnd) || IsIconic(hWnd)) return false;
            uint pid;
            GetWindowThreadProcessId(hWnd, out pid);
            if (ignorePid != 0 && pid == ignorePid) return false;
            var cls = new StringBuilder(128);
            GetClassName(hWnd, cls, cls.Capacity);
            string c = cls.ToString();
            if (c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "Progman" || c == "WorkerW" ||
                c == "NotifyIconOverflowWindow" || c == "TaskListThumbnailWnd" || c == "Windows.UI.Core.CoreWindow" ||
                c == "ForegroundStaging" || c == "MultitaskingViewFrame" || c == "XamlExplorerHostIslandWindow" ||
                c == "DV2ControlHost" || c == "EdgeUiInputTopWndClass") {
                return false;
            }
            int ex = GetWindowLong(hWnd, GWL_EXSTYLE);
            if ((ex & WS_EX_TOOLWINDOW) != 0) return false;
            int st = GetWindowLong(hWnd, GWL_STYLE);
            if ((st & (WS_CAPTION | WS_THICKFRAME)) == 0) return false;
            var sb = new StringBuilder(256);
            GetWindowText(hWnd, sb, sb.Capacity);
            string t = sb.ToString().Trim();
            if (t.Length == 0 || t == "桌面灵动岛" || t == "Program Manager") return false;
            title = t;
            return true;
        }

        public static string PollForeground(uint ignorePid) {
            IntPtr fg = GetForegroundWindow();
            string t;
            if (IsNormalAppWindow(fg, ignorePid, out t)) {
                _lastForeignHwnd = fg;
                _lastForeignTitle = t;
            }
            return _lastForeignTitle;
        }

        public static string TogglePinLastWindow() {
            string t;
            if (!IsNormalAppWindow(_lastForeignHwnd, 0, out t)) return "";
            int ex = GetWindowLong(_lastForeignHwnd, GWL_EXSTYLE);
            bool isTop = (ex & WS_EX_TOPMOST) != 0;
            SetWindowPos(_lastForeignHwnd, isTop ? HWND_NOTOPMOST : HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            _pinnedHwnd = isTop ? IntPtr.Zero : _lastForeignHwnd;
            return isTop ? ("unpinned:" + t) : ("pinned:" + t);
        }

        public static void SnapLastWindow(string mode) {
            string t;
            if (!IsNormalAppWindow(_lastForeignHwnd, 0, out t)) return;
            ShowWindow(_lastForeignHwnd, 9); // SW_RESTORE
            var wa = Screen.FromHandle(_lastForeignHwnd).WorkingArea;
            int x = wa.X, y = wa.Y, w = wa.Width, h = wa.Height;
            if (mode == "left") {
                w = wa.Width / 2;
            } else if (mode == "right") {
                x = wa.X + wa.Width / 2;
                w = wa.Width - wa.Width / 2;
            } else if (mode == "center") {
                w = (int)(wa.Width * 0.72);
                h = (int)(wa.Height * 0.82);
                x = wa.X + (wa.Width - w) / 2;
                y = wa.Y + (wa.Height - h) / 2;
            }
            SetWindowPos(_lastForeignHwnd, IntPtr.Zero, x, y, w, h, 0x0004 | SWP_NOACTIVATE);
        }

        public static void ToggleDesktopIcons() {
            IntPtr defView = IntPtr.Zero;
            IntPtr progman = FindWindow("Progman", null);
            if (progman != IntPtr.Zero) {
                defView = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
            }
            if (defView == IntPtr.Zero) {
                EnumWindows((h, l) => {
                    IntPtr child = FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null);
                    if (child != IntPtr.Zero) { defView = child; return false; }
                    return true;
                }, IntPtr.Zero);
            }
            if (defView != IntPtr.Zero) {
                SendMessage(defView, 0x0111, new IntPtr(0x7402), IntPtr.Zero);
            }
        }
    }
}
"@ -ReferencedAssemblies System.Windows.Forms, System.Drawing

$script:lastMicPoll = [DateTime]::MinValue
$script:cachedMicActive = $false
function Test-MicInUse() {
    $now = [DateTime]::UtcNow
    if (($now - $script:lastMicPoll).TotalSeconds -lt 2) { return $script:cachedMicActive }
    $script:lastMicPoll = $now
    $active = $false
    try {
        $base = "HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\microphone"
        if (Test-Path $base) {
            foreach ($sub in (Get-ChildItem $base -ErrorAction SilentlyContinue)) {
                $p = Get-ItemProperty $sub.PSPath -Name LastUsedTimeStop -ErrorAction SilentlyContinue
                if ($null -ne $p -and $p.LastUsedTimeStop -eq 0) { $active = $true; break }
                if ($sub.PSChildName -eq "NonPackaged") {
                    foreach ($np in (Get-ChildItem $sub.PSPath -ErrorAction SilentlyContinue)) {
                        $p2 = Get-ItemProperty $np.PSPath -Name LastUsedTimeStop -ErrorAction SilentlyContinue
                        if ($null -ne $p2 -and $p2.LastUsedTimeStop -eq 0) { $active = $true; break }
                    }
                    if ($active) { break }
                }
            }
        }
    } catch { }
    $script:cachedMicActive = $active
    return $active
}

$script:lastCamPoll = [DateTime]::MinValue
$script:cachedCamActive = $false
function Test-CamInUse() {
    $now = [DateTime]::UtcNow
    if (($now - $script:lastCamPoll).TotalSeconds -lt 2) { return $script:cachedCamActive }
    $script:lastCamPoll = $now
    $active = $false
    try {
        $base = "HKCU:\Software\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\webcam"
        if (Test-Path $base) {
            foreach ($sub in (Get-ChildItem $base -ErrorAction SilentlyContinue)) {
                $p = Get-ItemProperty $sub.PSPath -Name LastUsedTimeStop -ErrorAction SilentlyContinue
                if ($null -ne $p -and $p.LastUsedTimeStop -eq 0) { $active = $true; break }
                if ($sub.PSChildName -eq "NonPackaged") {
                    foreach ($np in (Get-ChildItem $sub.PSPath -ErrorAction SilentlyContinue)) {
                        $p2 = Get-ItemProperty $np.PSPath -Name LastUsedTimeStop -ErrorAction SilentlyContinue
                        if ($null -ne $p2 -and $p2.LastUsedTimeStop -eq 0) { $active = $true; break }
                    }
                    if ($active) { break }
                }
            }
        }
    } catch { }
    $script:cachedCamActive = $active
    return $active
}

$script:lastSharePoll = [DateTime]::MinValue
$script:cachedSharing = $false
function Test-ScreenSharing() {
    $now = [DateTime]::UtcNow
    if (($now - $script:lastSharePoll).TotalSeconds -lt 3) { return $script:cachedSharing }
    $script:lastSharePoll = $now
    $sharing = $false
    try {
        $procs = Get-Process -ErrorAction SilentlyContinue | Where-Object {
            $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match '正在共享屏幕|屏幕共享中|You are screen sharing|共享屏幕控制条'
        }
        if ($procs) { $sharing = $true }
    } catch { }
    $script:cachedSharing = $sharing
    return $sharing
}

$script:lastBtPoll = [DateTime]::MinValue
$script:cachedBtLow = $null
function Get-BluetoothLowBattery() {
    $now = [DateTime]::UtcNow
    if (($now - $script:lastBtPoll).TotalSeconds -lt 180) { return $script:cachedBtLow }
    $script:lastBtPoll = $now
    return $script:cachedBtLow
}

# 截图工具检测（画框/标注期间为 $true），供主进程临时隐藏灵动岛
$script:lastShotPoll = [DateTime]::MinValue
$script:cachedShotTool = $false
$script:lastShotEmitted = $false
function Test-ScreenshotTool {
    $now = [DateTime]::UtcNow
    if (($now - $script:lastShotPoll).TotalMilliseconds -lt 250) { return $script:cachedShotTool }
    $script:lastShotPoll = $now
    $hit = $false
    try {
        $hit = [DynamicIslandNative.WindowToolHelper]::HasScreenshotOverlay()
    } catch { }
    $script:cachedShotTool = $hit
    return $hit
}

$script:lastChatPoll = [DateTime]::MinValue
$script:cachedChatUnread = 0
function Get-ChatUnreadCount() {
    $now = [DateTime]::UtcNow
    if (($now - $script:lastChatPoll).TotalSeconds -lt 4) { return $script:cachedChatUnread }
    $script:lastChatPoll = $now
    $total = 0
    try {
        foreach ($p in (Get-Process -Name Weixin,WeChat,QQ,Feishu,DingTalk,WXWork -ErrorAction SilentlyContinue)) {
            if ($p.MainWindowTitle -match '\((\d+)\)') {
                $total += [int]$Matches[1]
            }
        }
    } catch { }
    $script:cachedChatUnread = $total
    return $total
}

function Get-CurrentStateJson() {
    $media = @{
        hasSession    = $false
        title         = ""
        artist        = ""
        album         = ""
        status        = "None"
        sourceApp     = ""
        thumbnail     = ""
        positionSec   = 0
        durationSec   = 0
        lastUpdatedMs = 0
    }

    try {
        if ($null -eq $script:mgr) {
            $script:mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
        }
        if ($null -ne $script:mgr) {
            $session = $script:mgr.GetCurrentSession()
            if ($null -ne $session) {
                $info = Await-WinRT ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
                $playback = $session.GetPlaybackInfo()
                $timeline = $null
                try { $timeline = $session.GetTimelineProperties() } catch { }
                if ($null -ne $info) {
                    $title  = if ($info.Title) { "$($info.Title)" } else { "" }
                    $artist = if ($info.Artist) { "$($info.Artist)" } else { "" }
                    $album  = if ($info.AlbumTitle) { "$($info.AlbumTitle)" } else { "" }
                    $status = if ($playback) { "$($playback.PlaybackStatus)" } else { "Paused" }
                    $appId  = if ($session.SourceAppUserModelId) { "$($session.SourceAppUserModelId)" } else { "" }

                    $trackKey = "$title|$artist|$album"
                    if ($trackKey -ne $script:lastTrackKey) {
                        $script:lastTrackKey = $trackKey
                        $script:cachedThumb = Get-ThumbnailBase64 $info.Thumbnail
                        $script:thumbSentForKey = ""
                    }

                    $thumbOut = "__KEEP__"
                    if ($script:thumbSentForKey -ne $trackKey) {
                        $thumbOut = $script:cachedThumb
                        $script:thumbSentForKey = $trackKey
                    }

                    $posSec = 0
                    $durSec = 0
                    $updMs  = 0
                    if ($null -ne $timeline) {
                        try {
                            $posSec = [Math]::Round($timeline.Position.TotalSeconds, 2)
                            $durSec = [Math]::Round($timeline.EndTime.TotalSeconds, 2)
                            $updMs  = [long]$timeline.LastUpdatedTime.ToUnixTimeMilliseconds()
                        } catch { }
                    }

                    $media.hasSession    = $true
                    $media.title         = $title
                    $media.artist        = $artist
                    $media.album         = $album
                    $media.status        = $status
                    $media.sourceApp     = $appId
                    $media.thumbnail     = $thumbOut
                    $media.positionSec   = $posSec
                    $media.durationSec   = $durSec
                    $media.lastUpdatedMs = $updMs
                }
            } else {
                $script:lastTrackKey = ""
                $script:cachedThumb = ""
                $script:thumbSentForKey = ""
            }
        }
    } catch { }

    # Audio & Display Brightness state
    $vol = [DynamicIslandNative.AudioHelper]::GetVolume()
    $muted = [DynamicIslandNative.AudioHelper]::GetMute()
    $audioDevice = [DynamicIslandNative.AudioHelper]::GetDeviceFriendlyName()
    $bright = Get-ScreenBrightness
    $net = Get-NetworkSpeed
    $usbDrives = @(Get-RemovableDrives)
    $isFullscreen = [DynamicIslandNative.SystemEventHelper]::IsForegroundFullscreen([uint32]$script:ignorePid)
    # 截图工具处于画框/标注状态（供主进程取消置顶；截图期间也不按全屏隐藏，避免隐藏后再跳出来）
    $shotTool = $false
    try { $shotTool = [DynamicIslandNative.WindowToolHelper]::IsScreenshotActive() } catch { }
    if ($shotTool) { $isFullscreen = $false }

    # Battery state
    $ps = [System.Windows.Forms.SystemInformation]::PowerStatus
    $hasBattery = ($ps.BatteryChargeStatus -band [System.Windows.Forms.BatteryChargeStatus]::NoSystemBattery) -eq 0
    $batteryPercent = if ($hasBattery) { [int][Math]::Round($ps.BatteryLifePercent * 100) } else { 100 }
    $isCharging = ($ps.PowerLineStatus -eq [System.Windows.Forms.PowerLineStatus]::Online)

    $fgTitle = [DynamicIslandNative.WindowToolHelper]::PollForeground([uint32]$script:ignorePid)
    $capsLock = [DynamicIslandNative.WindowToolHelper]::IsCapsLockOn()
    $micActive = Test-MicInUse
    $camActive = Test-CamInUse
    $screenSharing = Test-ScreenSharing
    $btLow = Get-BluetoothLowBattery
    $chatUnread = Get-ChatUnreadCount
    $flashSeq = [DynamicIslandNative.WindowToolHelper]::GetFlashSeq()
    $flashApp = [DynamicIslandNative.WindowToolHelper]::GetLastFlashApp()
    $usbSeq = [DynamicIslandNative.WindowToolHelper]::GetUsbSeq()
    $usbEvent = [DynamicIslandNative.WindowToolHelper]::GetLastUsbEvent()

    $payload = @{
        media      = $media
        audio      = @{
            volume     = $vol
            muted      = $muted
            deviceName = $audioDevice
        }
        display    = @{
            brightness = $bright
        }
        net        = $net
        drives     = $usbDrives
        fullscreen = $isFullscreen
        battery    = @{
            hasBattery = $hasBattery
            percent    = $batteryPercent
            charging   = $isCharging
        }
        capsLock      = $capsLock
        micActive     = $micActive
        camActive     = $camActive
        screenSharing = $screenSharing
        screenshotTool = $shotTool
        fgTitle       = $fgTitle
        btLow      = $btLow
        chatUnread = $chatUnread
        flashSeq   = $flashSeq
        flashApp   = $flashApp
        usbSeq     = $usbSeq
        usbEvent   = $usbEvent
    }
    return ($payload | ConvertTo-Json -Compress -Depth 4)
}

function Handle-Command($cmdLine) {
    if ([string]::IsNullOrWhiteSpace($cmdLine)) { return }
    $cmd = $cmdLine.Trim()
    try {
        if ($cmd -eq "playpause") {
            $handled = $false
            if ($null -ne $script:mgr) {
                $s = $script:mgr.GetCurrentSession()
                if ($null -ne $s) {
                    $ok = Await-WinRT ($s.TryTogglePlayPauseAsync()) ([bool]) 350
                    if ($ok -eq $true) { $handled = $true }
                }
            }
            if (-not $handled) { [DynamicIslandNative.AudioHelper]::SendMediaKey(0xB3) }
        }
        elseif ($cmd -eq "next") {
            $handled = $false
            if ($null -ne $script:mgr) {
                $s = $script:mgr.GetCurrentSession()
                if ($null -ne $s) {
                    $ok = Await-WinRT ($s.TrySkipNextAsync()) ([bool]) 350
                    if ($ok -eq $true) { $handled = $true }
                }
            }
            if (-not $handled) { [DynamicIslandNative.AudioHelper]::SendMediaKey(0xB0) }
        }
        elseif ($cmd -eq "prev") {
            $handled = $false
            if ($null -ne $script:mgr) {
                $s = $script:mgr.GetCurrentSession()
                if ($null -ne $s) {
                    $ok = Await-WinRT ($s.TrySkipPreviousAsync()) ([bool]) 350
                    if ($ok -eq $true) { $handled = $true }
                }
            }
            if (-not $handled) { [DynamicIslandNative.AudioHelper]::SendMediaKey(0xB1) }
        }
        elseif ($cmd -eq "mute") {
            [DynamicIslandNative.AudioHelper]::ToggleMute()
        }
        elseif ($cmd.StartsWith("volume:")) {
            $val = 50
            if ([int]::TryParse($cmd.Substring(7), [ref]$val)) {
                [DynamicIslandNative.AudioHelper]::SetVolume($val)
            }
        }
        elseif ($cmd.StartsWith("brightness:")) {
            $val = 50
            if ([int]::TryParse($cmd.Substring(11), [ref]$val)) {
                Set-ScreenBrightness $val
            }
        }
        elseif ($cmd.StartsWith("warmth:")) {
            $val = 0
            if ([int]::TryParse($cmd.Substring(7), [ref]$val)) {
                $script:warmthApplied = $val
                [DynamicIslandNative.WarmthHelper]::SetWarmth($val) | Out-Null
            }
        }
        elseif ($cmd.StartsWith("trayblink:")) {
            $flag = 0
            if ([int]::TryParse($cmd.Substring(10), [ref]$flag)) {
                [DynamicIslandNative.WindowToolHelper]::SetTrayBlinkWatcher($flag -eq 1)
            }
        }
        elseif ($cmd.StartsWith("ignorepid:")) {
            $pidVal = 0
            if ([int]::TryParse($cmd.Substring(10), [ref]$pidVal)) {
                $script:ignorePid = $pidVal
            }
        }
        elseif ($cmd -eq "pin-prev") {
            [DynamicIslandNative.WindowToolHelper]::TogglePinLastWindow() | Out-Null
        }
        elseif ($cmd.StartsWith("snap-prev:")) {
            $mode = $cmd.Substring(10).Trim()
            [DynamicIslandNative.WindowToolHelper]::SnapLastWindow($mode)
        }
        elseif ($cmd -eq "toggle-desktop-icons") {
            [DynamicIslandNative.WindowToolHelper]::ToggleDesktopIcons()
        }
        elseif ($cmd -eq "lock-screen") {
            [DynamicIslandNative.WindowToolHelper]::LockWorkStation() | Out-Null
        }
    } catch { }
}

# Background stdin reader + Shell taskbar flash hook + Tray icon blink watcher + screenshot watcher + periodic state push loop
[DynamicIslandNative.WindowToolHelper]::StartShellFlashHook()
[DynamicIslandNative.WindowToolHelper]::StartTrayBlinkWatcher()
[DynamicIslandNative.WindowToolHelper]::StartScreenshotWatcher()
[DynamicIslandNative.StdinReader]::Start()
$lastEmit = [DateTime]::MinValue

try {
    while ($true) {
        $acted = $false
        $mediaCmdActed = $false
        while ($true) {
            $line = [DynamicIslandNative.StdinReader]::TryDequeue()
            if ($null -eq $line) { break }
            Handle-Command $line
            $acted = $true
            if ($line -eq "playpause" -or $line -eq "next" -or $line -eq "prev") { $mediaCmdActed = $true }
        }
        if ($mediaCmdActed) {
            Start-Sleep -Milliseconds 180
        }

        # 截图状态一变就立刻推送，保证画框时尽快取消置顶、结束后尽快恢复
        try {
            $shotNow = [DynamicIslandNative.WindowToolHelper]::IsScreenshotActive()
            if ($shotNow -ne $script:lastShotEmitted) {
                $script:lastShotEmitted = $shotNow
                $acted = $true
            }
        } catch { }

        $now = [DateTime]::UtcNow
        if ($acted -or ($now - $lastEmit).TotalMilliseconds -ge 1000) {
            $json = Get-CurrentStateJson
            [Console]::Out.WriteLine($json)
            [Console]::Out.Flush()
            $lastEmit = $now
        }

        if ([DynamicIslandNative.StdinReader]::IsEof()) {
            break
        }

        Start-Sleep -Milliseconds 60
    }
} finally {
    if ($script:warmthApplied -gt 0) {
        [DynamicIslandNative.WarmthHelper]::SetWarmth(0) | Out-Null
    }
}
