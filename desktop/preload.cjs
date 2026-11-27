const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  chooseFolder: (recursive, language) => ipcRenderer.invoke('choose-folder', recursive, language),
  readImage: id => ipcRenderer.invoke('read-image', id),
  forgetImages: ids => ipcRenderer.invoke('forget-images', ids),
  resize: (source, settings) => ipcRenderer.invoke('resize-image', source, settings),
  resizeFile: (id, settings) => ipcRenderer.invoke('resize-file', id, settings),
  preview: source => ipcRenderer.invoke('preview-image', source),
  chooseOutput: language => ipcRenderer.invoke('choose-output', language),
  saveImage: (token, name, bytes, subdir) => ipcRenderer.invoke('save-image', token, name, bytes, subdir),
  zipBegin: (language, defaultName) => ipcRenderer.invoke('zip-begin', language, defaultName),
  zipAdd: (token, name, bytes) => ipcRenderer.invoke('zip-add', token, name, bytes),
  zipEnd: token => ipcRenderer.invoke('zip-end', token),
  zipAbort: token => ipcRenderer.invoke('zip-abort', token),
  takeOpenedFiles: () => ipcRenderer.invoke('take-opened-files'),
  installSendTo: () => ipcRenderer.invoke('install-send-to'),
  onOpenFiles: callback => { ipcRenderer.on('open-files', (_event, files) => callback(files)); }
});
