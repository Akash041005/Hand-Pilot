const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('handpilot', {
  moveCursor: (x, y) => ipcRenderer.send('move-cursor', x, y),
  leftClick: () => ipcRenderer.send('left-click'),
  rightClick: () => ipcRenderer.send('right-click'),
  leftClickDown: () => ipcRenderer.send('left-click-down'),
  leftClickUp: () => ipcRenderer.send('left-click-up'),
  scroll: (deltaY) => ipcRenderer.send('scroll', deltaY),
  screenshot: () => ipcRenderer.send('screenshot'),
  switchWindow: (direction) => ipcRenderer.send('switch-window', direction),
  altTab: (direction) => ipcRenderer.send('alt-tab', direction),
  winTab: () => ipcRenderer.send('win-tab'),
  zoom: (direction) => ipcRenderer.send('zoom', direction),
  getScreenSize: () => ipcRenderer.invoke('get-screen-size'),
  getTrackingState: () => ipcRenderer.invoke('get-tracking-state'),
  setTrackingState: (state) => ipcRenderer.send('set-tracking-state', state),
  onTrackingStateChanged: (callback) => {
    ipcRenderer.on('tracking-state-changed', (event, state) => callback(state));
  }
});
