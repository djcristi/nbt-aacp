// SPDX-License-Identifier: GPL-3.0-only
const { BrowserWindow, Menu } = require('electron');
const { join } = require('node:path');

function openWindow(root, { offscreen = false } = {}) {
  const darwin = process.platform === 'darwin';
  const window = new BrowserWindow({
    title: 'myNBT Apps Manager',
    width: 1040,
    height: 680,
    minWidth: 760,
    minHeight: 550,
    backgroundColor: '#0f1115',
    icon: join(root, 'manager/assets/icon.png'),
    show: !offscreen,
    useContentSize: true,
    autoHideMenuBar: true,
    ...(darwin ? { titleBarStyle: 'hiddenInset' } : {}),
    webPreferences: {
      preload: join(root, 'manager/src/main/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      offscreen,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  if (darwin) {
    window.webContents.on('context-menu', (_event, params) => {
      const template = params.isEditable ? [
        { role: 'undo', enabled: params.editFlags.canUndo },
        { role: 'redo', enabled: params.editFlags.canRedo },
        { type: 'separator' },
        { role: 'cut', enabled: params.editFlags.canCut },
        { role: 'copy', enabled: params.editFlags.canCopy },
        { role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { role: 'selectAll', enabled: params.editFlags.canSelectAll },
      ] : params.selectionText ? [{ role: 'copy' }] : [];
      if (template.length) Menu.buildFromTemplate(template).popup({ window });
    });
  }
  const loaded = window.loadFile(join(root, 'manager/src/renderer/index.html'), { query: { os: process.platform } });
  return { window, loaded };
}

module.exports = { openWindow };
