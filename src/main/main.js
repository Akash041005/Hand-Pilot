const { app, BrowserWindow, Tray, Menu, screen, nativeImage, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const log = require('electron-log');

app.commandLine.appendSwitch('disable-gpu-suspend');
app.commandLine.appendSwitch('disable-background-timer-throttling');

log.initialize();
log.transports.file.level = 'info';
log.transports.file.maxSize = 5 * 1024 * 1024;
log.transports.console.level = 'debug';

log.info('HandPilot starting...');

let mainWindow = null;
let tray = null;
let isQuitting = false;
let isTracking = true;

const systemController = require('./systemController');
const { setupIPC } = require('./ipcHandlers');

function createWindow() {
  log.info('Creating main window...');
  
  const { width: screenWidth, height: screenHeight } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: 400,
    height: 350,
    x: screenWidth - 420,
    y: screenHeight - 370,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      log.info('Window hidden to tray');
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  log.info('Main window created');
}

function createTray() {
  log.info('Creating system tray...');
  
  const iconPath = path.join(__dirname, '../../assets/tray-icon.png');
  let trayIcon;
  
  try {
    trayIcon = nativeImage.createFromPath(iconPath);
    if (trayIcon.isEmpty()) {
      trayIcon = createDefaultTrayIcon();
    }
  } catch (e) {
    log.warn('Could not load tray icon, using default');
    trayIcon = createDefaultTrayIcon();
  }

  tray = new Tray(trayIcon.resize({ width: 16, height: 16 }));

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show/Hide',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isVisible()) {
            mainWindow.hide();
          } else {
            mainWindow.show();
          }
        }
      }
    },
    {
      label: 'Start Tracking',
      type: 'checkbox',
      checked: isTracking,
      click: (menuItem) => {
        isTracking = menuItem.checked;
        if (mainWindow) {
          mainWindow.webContents.send('tracking-state-changed', isTracking);
        }
        log.info(`Tracking ${isTracking ? 'enabled' : 'disabled'}`);
      }
    },
    { type: 'separator' },
    {
      label: 'Exit',
      click: () => {
        isQuitting = true;
        systemController.destroy();
        app.quit();
      }
    }
  ]);

  tray.setToolTip('HandPilot - Gesture Control');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
      }
    }
  });

  log.info('System tray created');
}

function createDefaultTrayIcon() {
  const size = 32;
  const canvas = Buffer.alloc(size * size * 4);
  
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const cx = size / 2;
      const cy = size / 2;
      const r = size / 2 - 2;
      const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      
      if (dist <= r) {
        canvas[idx] = 0;
        canvas[idx + 1] = 217;
        canvas[idx + 2] = 255;
        canvas[idx + 3] = 255;
      } else {
        canvas[idx] = 0;
        canvas[idx + 1] = 0;
        canvas[idx + 2] = 0;
        canvas[idx + 3] = 0;
      }
    }
  }
  
  return nativeImage.createFromBuffer(canvas, { width: size, height: size });
}

process.on('uncaughtException', (error) => {
  log.error('Uncaught exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  log.error('Unhandled rejection at:', promise, 'reason:', reason);
});

app.whenReady().then(() => {
  log.info('App ready');
  systemController.initialize();
  createWindow();
  createTray();
  setupIPC();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    systemController.destroy();
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  systemController.destroy();
  log.info('HandPilot shutting down...');
});
