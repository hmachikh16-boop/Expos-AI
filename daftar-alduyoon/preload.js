'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('debtApp', {
  exportPDF: function (html) {
    return ipcRenderer.invoke('export-pdf', html);
  }
});
