# Mini DJ — keep the player browser out of the way (Windows only).
# Every top-level window of the browser started with Mini DJ's own profile becomes a tool window that never takes the focus
# (no taskbar button, no Alt+Tab) and goes far off every monitor. It stays SHOWN: a hidden or minimized window draws no frames,
# and the live video view is that window's screencast. Called by lib/dj.cjs after it starts the browser.
param([string]$Profile)
$ErrorActionPreference = 'SilentlyContinue'
if (-not ('MiniDjWin' -as [type])) {
Add-Type @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public static class MiniDjWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr")] static extern IntPtr GetLong(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtr")] static extern IntPtr SetLong(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint f);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  public static int Tuck(uint[] pids) {
    var set = new HashSet<uint>(pids); int n = 0;
    EnumWindows((h, l) => { uint pid; GetWindowThreadProcessId(h, out pid);
      if (!set.Contains(pid) || !IsWindowVisible(h) || GetWindowTextLength(h) == 0) return true;
      long ex = GetLong(h, -20).ToInt64(), want = (ex | 0x80L | 0x08000000L) & ~0x40000L;     // + TOOLWINDOW + NOACTIVATE − APPWINDOW
      SetWindowPos(h, new IntPtr(1), -12000, -12000, 1280, 720, 0x0010 | 0x0200);              // FIRST far away (2026-11-28: the show below came first and flashed it on his screen); bottom of the z-order; NOACTIVATE | NOOWNERZORDER
      if (ex != want) { ShowWindow(h, 0); SetLong(h, -20, new IntPtr(want)); ShowWindow(h, 4); SetWindowPos(h, new IntPtr(1), -12000, -12000, 1280, 720, 0x0010 | 0x0200); }   // the taskbar only notices after a hide/show
      n++; return true; }, IntPtr.Zero);
    return n;
  }
}
'@
}
$pids = @(Get-CimInstance Win32_Process -Filter "Name='brave.exe' OR Name='chrome.exe' OR Name='msedge.exe' OR Name='chromium.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($Profile) } | ForEach-Object { [uint32]$_.ProcessId })
if ($pids.Count) { [MiniDjWin]::Tuck($pids) } else { 0 }
