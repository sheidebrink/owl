const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  startRecording: () => ipcRenderer.invoke('start-recording'),
  stopRecording: () => ipcRenderer.invoke('stop-recording'),
  captureScreenshot: (url) => ipcRenderer.invoke('capture-screenshot', url),
  logConsoleError: (error) => ipcRenderer.send('log-console-error', error),
  logPerformance: (metrics) => ipcRenderer.send('log-performance', metrics),
  getRecordingStatus: () => ipcRenderer.invoke('get-recording-status'),
  getRecordings: () => ipcRenderer.invoke('get-recordings'),
  loadRecording: (filepath) => ipcRenderer.invoke('load-recording', filepath)
});
