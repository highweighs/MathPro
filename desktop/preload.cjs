'use strict';

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('mathproDesktop', {
  platform: process.platform,
  electron: process.versions.electron,
  chrome: process.versions.chrome
});