const { spawn, execSync } = require('child_process');
const log = require('electron-log');

class SystemController {
  constructor() {
    this.psProcess = null;
    this.commandQueue = [];
    this.isProcessing = false;
    this.lastCursorX = 0;
    this.lastCursorY = 0;
    this.ready = false;
  }

  initialize() {
    log.info('Initializing SystemController...');
    this.startPowerShellProcess();
  }

  startPowerShellProcess() {
    const psScript = `
Add-Type @"
using System;
using System.Runtime.InteropServices;

public class CursorController {
    [DllImport("user32.dll")]
    public static extern bool SetCursorPos(int X, int Y);
    
    [DllImport("user32.dll")]
    public static extern void mouse_event(uint dwFlags, int dx, int dy, int dwData, int dwExtraInfo);
    
    [DllImport("user32.dll")]
    public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
    
    public const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    public const uint MOUSEEVENTF_LEFTUP = 0x0004;
    public const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
    public const uint MOUSEEVENTF_RIGHTUP = 0x0010;
    public const uint MOUSEEVENTF_WHEEL = 0x0800;
    
    public const byte VK_LMENU = 0xA4;
    public const byte VK_TAB = 0x09;
    public const byte VK_LWIN = 0x5B;
    public const uint KEYEVENTF_KEYDOWN = 0x0000;
    public const uint KEYEVENTF_KEYUP = 0x0002;
    
    public static void MoveCursor(int x, int y) {
        SetCursorPos(x, y);
    }
    
    public static void LeftClick() {
        mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
        System.Threading.Thread.Sleep(10);
        mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
    }
    
    public static void RightClick() {
        mouse_event(MOUSEEVENTF_RIGHTDOWN, 0, 0, 0, 0);
        System.Threading.Thread.Sleep(10);
        mouse_event(MOUSEEVENTF_RIGHTUP, 0, 0, 0, 0);
    }
    
    public static void LeftDown() {
        mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0);
    }
    
    public static void LeftUp() {
        mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0);
    }
    
    public static void Scroll(int delta) {
        mouse_event(MOUSEEVENTF_WHEEL, 0, 0, delta, 0);
    }
    
    public static void AltTabForward() {
        keybd_event(VK_LMENU, 0, KEYEVENTF_KEYDOWN, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_TAB, 0, KEYEVENTF_KEYDOWN, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_TAB, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_LMENU, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }
    
    public static void AltTabBackward() {
        keybd_event(VK_LMENU, 0, KEYEVENTF_KEYDOWN, UIntPtr.Zero);
        keybd_event(0x10, 0, KEYEVENTF_KEYDOWN, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_TAB, 0, KEYEVENTF_KEYDOWN, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_TAB, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(0x10, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        keybd_event(VK_LMENU, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }
    
    public static void WinTab() {
        keybd_event(VK_LWIN, 0, KEYEVENTF_KEYDOWN, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_TAB, 0, KEYEVENTF_KEYDOWN, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_TAB, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
        System.Threading.Thread.Sleep(50);
        keybd_event(VK_LWIN, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
    }
}
"@

Write-Host "READY"

while ($true) {
    $line = [Console]::ReadLine()
    if ($line -eq "EXIT") { break }
    
    try {
        $parts = $line.Split("|")
        $cmd = $parts[0]
        
        switch ($cmd) {
            "MOVE" {
                $x = [int]$parts[1]
                $y = [int]$parts[2]
                [CursorController]::MoveCursor($x, $y)
                Write-Host "OK"
            }
            "CLICK" {
                [CursorController]::LeftClick()
                Write-Host "OK"
            }
            "RCLICK" {
                [CursorController]::RightClick()
                Write-Host "OK"
            }
            "DOWN" {
                [CursorController]::LeftDown()
                Write-Host "OK"
            }
            "UP" {
                [CursorController]::LeftUp()
                Write-Host "OK"
            }
            "SCROLL" {
                $delta = [int]$parts[1]
                [CursorController]::Scroll($delta)
                Write-Host "OK"
            }
            "ALTTAB_FWD" {
                [CursorController]::AltTabForward()
                Write-Host "OK"
            }
            "ALTTAB_BWD" {
                [CursorController]::AltTabBackward()
                Write-Host "OK"
            }
            "WINTAB" {
                [CursorController]::WinTab()
                Write-Host "OK"
            }
        }
    } catch {
        Write-Host "ERROR:$_"
    }
}
`;

    this.psProcess = spawn('powershell.exe', [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy', 'Bypass',
      '-Command', psScript
    ], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    this.psProcess.stdout.setEncoding('utf8');
    this.psProcess.stderr.setEncoding('utf8');

    this.psProcess.stdout.on('data', (data) => {
      const text = data.toString().trim();
      if (text) log.info('PowerShell stdout:', text);
      
      const lines = text.split('\n');
      for (const line of lines) {
        if (line.startsWith('READY')) {
          this.ready = true;
          log.info('PowerShell ready, processing commands...');
          this.processNextCommand();
        } else if (line.startsWith('OK')) {
          this.isProcessing = false;
          this.processNextCommand();
        } else if (line.startsWith('ERROR:')) {
          log.error('PowerShell error:', line);
          this.isProcessing = false;
          this.processNextCommand();
        }
      }
    });

    this.psProcess.stderr.on('data', (data) => {
      log.error('PowerShell stderr:', data.toString());
    });

    this.psProcess.on('error', (err) => {
      log.error('PowerShell process error:', err);
    });

    this.psProcess.on('close', () => {
      log.info('PowerShell process closed, restarting...');
      this.ready = false;
      setTimeout(() => this.startPowerShellProcess(), 1000);
    });

    log.info('PowerShell controller started');
  }

  processNextCommand() {
    if (this.commandQueue.length > 0 && !this.isProcessing && this.ready) {
      this.isProcessing = true;
      const cmd = this.commandQueue.shift();
      log.info('Sending command:', cmd);
      this.psProcess.stdin.write(cmd + '\n');
    }
  }

  queueCommand(cmd) {
    this.commandQueue.push(cmd);
    this.processNextCommand();
  }

  moveCursor(x, y) {
    if (this.ready) {
      this.queueCommand(`MOVE|${Math.round(x)}|${Math.round(y)}`);
    } else {
      this.fallbackMoveCursor(x, y);
    }
  }

  fallbackMoveCursor(x, y) {
    try {
      execSync(`powershell.exe -Command "[System.Windows.Forms.Cursor]::Position = [System.Drawing.Point]::new(${Math.round(x)}, ${Math.round(y)})"`, { windowsHide: true });
    } catch (e) {
      log.error('Fallback cursor move failed:', e);
    }
  }

  leftClick() {
    log.info('Action: Left click');
    this.queueCommand('CLICK');
  }

  rightClick() {
    log.info('Action: Right click');
    this.queueCommand('RCLICK');
  }

  leftClickDown() {
    log.info('Action: Left click down (drag start)');
    this.queueCommand('DOWN');
  }

  leftClickUp() {
    log.info('Action: Left click up (drag end)');
    this.queueCommand('UP');
  }

  scroll(delta) {
    const wheelDelta = delta > 0 ? -120 : 120;
    this.queueCommand(`SCROLL|${wheelDelta}`);
  }

  altTab(direction) {
    if (direction === 'next') {
      log.info('Action: ALT+TAB (next window)');
      this.queueCommand('ALTTAB_FWD');
    } else {
      log.info('Action: ALT+SHIFT+TAB (previous window)');
      this.queueCommand('ALTTAB_BWD');
    }
  }

  winTab() {
    log.info('Action: WIN+TAB (Task View)');
    this.queueCommand('WINTAB');
  }

  destroy() {
    if (this.psProcess) {
      try {
        this.psProcess.stdin.write('EXIT\n');
      } catch (e) {}
      this.psProcess.kill();
    }
  }
}

module.exports = new SystemController();
