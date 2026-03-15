const { ipcMain, screen, app } = require('electron');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const log = require('electron-log');
const systemController = require('./systemController');

let isTracking = true;

function setupIPC() {
  ipcMain.handle('get-screen-size', () => {
    const primaryDisplay = screen.getPrimaryDisplay();
    return {
      width: primaryDisplay.workAreaSize.width,
      height: primaryDisplay.workAreaSize.height
    };
  });

  ipcMain.on('move-cursor', (event, x, y) => {
    log.info('Moving cursor to:', x, y);
    
    const display = screen.getPrimaryDisplay();
    const targetX = Math.round(x * display.bounds.width / 100);
    const targetY = Math.round(y * display.bounds.height / 100);
    
    systemController.moveCursor(targetX, targetY);
  });

  ipcMain.on('left-click', () => {
    log.info('IPC: Left click');
    systemController.leftClick();
  });

  ipcMain.on('right-click', () => {
    log.info('IPC: Right click');
    systemController.rightClick();
  });

  ipcMain.on('left-click-down', () => {
    log.info('IPC: Left click down (drag start)');
    systemController.leftClickDown();
  });

  ipcMain.on('left-click-up', () => {
    log.info('IPC: Left click up (drag end)');
    systemController.leftClickUp();
  });

  ipcMain.on('scroll', (event, deltaY) => {
    log.info('IPC: Scroll:', deltaY);
    systemController.scroll(deltaY);
  });

  ipcMain.on('alt-tab', (event, direction) => {
    log.info('IPC: Alt+Tab:', direction);
    systemController.altTab(direction);
  });

  ipcMain.on('win-tab', () => {
    log.info('IPC: Win+Tab');
    systemController.winTab();
  });

  ipcMain.on('screenshot', async () => {
    log.info('IPC: Screenshot');
    try {
      const { desktopCapturer } = require('electron');
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: screen.getPrimaryDisplay().workAreaSize
      });
      
      if (sources.length > 0) {
        const screenshot = sources[0].thumbnail;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const picturesPath = app.getPath('pictures');
        const screenshotsDir = path.join(picturesPath, 'HandPilot Screenshots');
        
        if (!fs.existsSync(screenshotsDir)) {
          fs.mkdirSync(screenshotsDir, { recursive: true });
        }
        
        const filePath = path.join(screenshotsDir, `screenshot-${timestamp}.png`);
        fs.writeFileSync(filePath, screenshot.toPNG());
        log.info('Screenshot saved to:', filePath);
        
        exec(`explorer "${filePath}"`, { windowsHide: true });
      }
    } catch (e) {
      log.error('Failed to screenshot:', e);
    }
  });

  ipcMain.on('switch-window', (event, direction) => {
    log.info('IPC: Switch window:', direction);
    systemController.altTab(direction);
  });

  ipcMain.on('zoom', (event, direction) => {
    log.info('IPC: Zoom:', direction);
  });

  ipcMain.handle('get-tracking-state', () => {
    return isTracking;
  });

  ipcMain.on('set-tracking-state', (event, state) => {
    isTracking = state;
    log.info(`Tracking ${state ? 'enabled' : 'disabled'}`);
  });
}

module.exports = { setupIPC };
