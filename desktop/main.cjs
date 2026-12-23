'use strict';

const { app, BrowserWindow, Menu, shell, screen } = require('electron');
const path = require('path');

const INDEX = path.join(__dirname, '..', 'index.html');
const ICON = path.join(__dirname, 'icon-black.ico');
const DESIGN_WIDTH = 1360;
const DESIGN_HEIGHT = 860;
const MIN_WIDTH = 1040;
const MIN_HEIGHT = 680;
const EDGE = 24;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function boundsForDisplay(display) {
  const area = display.workArea;
  const maxWidth = Math.max(640, area.width - EDGE * 2);
  const maxHeight = Math.max(480, area.height - EDGE * 2);
  const minWidth = Math.min(MIN_WIDTH, maxWidth);
  const minHeight = Math.min(MIN_HEIGHT, maxHeight);
  const width = clamp(Math.round(area.width * 0.86), minWidth, Math.min(DESIGN_WIDTH, maxWidth));
  const height = clamp(Math.round(area.height * 0.88), minHeight, Math.min(DESIGN_HEIGHT, maxHeight));
  return {
    width: width,
    height: height,
    minWidth: minWidth,
    minHeight: minHeight,
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + (area.height - height) / 2)
  };
}

function fitToWorkArea(win) {
  if (win.isDestroyed()) return;
  const display = screen.getDisplayMatching(win.getBounds());
  const area = display.workArea;
  const current = win.getBounds();
  const maxWidth = Math.max(640, area.width - EDGE * 2);
  const maxHeight = Math.max(480, area.height - EDGE * 2);
  win.setMinimumSize(Math.min(MIN_WIDTH, maxWidth), Math.min(MIN_HEIGHT, maxHeight));
  const width = Math.min(current.width, maxWidth);
  const height = Math.min(current.height, maxHeight);
  const x = clamp(current.x, area.x - width + 120, area.x + area.width - 120);
  const y = clamp(current.y, area.y, area.y + area.height - 120);
  if (x !== current.x || y !== current.y || width !== current.width || height !== current.height) {
    win.setBounds({ x: x, y: y, width: width, height: height });
  }
}

function createWindow() {
  const bounds = boundsForDisplay(screen.getPrimaryDisplay());
  const win = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    minWidth: bounds.minWidth,
    minHeight: bounds.minHeight,
    x: bounds.x,
    y: bounds.y,
    backgroundColor: '#090f12',
    title: 'MathPro · 数学分析学习伴侣',
    icon: ICON,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  win.once('ready-to-show', function () { win.show(); });
  win.loadFile(INDEX);

  win.webContents.setWindowOpenHandler(function (details) {
    if (/^https?:\/\//i.test(details.url)) shell.openExternal(details.url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', function (event, url) {
    if (url.indexOf('file://') !== 0) event.preventDefault();
  });

  const keepVisible = function () { fitToWorkArea(win); };
  screen.on('display-metrics-changed', keepVisible);
  screen.on('display-added', keepVisible);
  screen.on('display-removed', keepVisible);
  win.on('closed', function () {
    screen.removeListener('display-metrics-changed', keepVisible);
    screen.removeListener('display-added', keepVisible);
    screen.removeListener('display-removed', keepVisible);
  });
}

app.whenReady().then(function () {
  Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});