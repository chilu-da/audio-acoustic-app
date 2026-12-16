import { app, BrowserWindow, Menu, dialog, ipcMain } from 'electron';
import path from 'path';

// 二重起動防止
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false, // 簡易化のため一旦false。セキュリティ的にはtrue推奨だが、ローカルアプリなら許容範囲。
    },
  });

  // メニューバーの作成
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open File',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const { filePaths } = await dialog.showOpenDialog(win, {
              properties: ['openFile'],
              filters: [{ name: 'Audio Files', extensions: ['wav', 'mp3', 'flac', 'aac', 'ogg', 'm4a'] }]
            });
            if (filePaths && filePaths.length > 0) {
              win.webContents.send('menu-open-file-reply', filePaths[0]);
            }
          }
        },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        {
          label: 'Theme',
          submenu: [
            {
              label: 'Dark Mode',
              click: () => win.webContents.send('menu-change-theme', 'dark')
            },
            {
              label: 'Light Mode',
              click: () => win.webContents.send('menu-change-theme', 'light')
            }
          ]
        }
      ]
    },
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { role: 'close' }
      ]
    },
    {
      role: 'help',
      submenu: [
        {
          label: 'Learn More',
          click: async () => {
            const { shell } = require('electron');
            await shell.openExternal('https://electronjs.org');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  // 開発モードかどうか判定
  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    // 開発時はViteのサーバーに接続
    win.loadURL('http://127.0.0.1:5173');
    // 開発ツールを開く
    win.webContents.openDevTools();
  } else {
    // 本番時はビルドされたファイルを読み込む
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
