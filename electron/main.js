const { app, BrowserWindow, Tray, Menu, nativeImage, clipboard, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const db = require('./database');

let mainWindow = null;
let tray = null;
let isQuitting = false;

// 剪贴板状态缓存（用于去重）
let lastText = '';
let lastImageHash = '';

function createTrayIcon() {
  const size = 16;
  const canvas = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isBorder = x === 0 || x === size - 1 || y === 0 || y === size - 1;
      const isInner = x === Math.floor(size / 2) - 2 || x === Math.floor(size / 2) + 2;

      if (isBorder) {
        canvas[idx] = 66;      canvas[idx + 1] = 165;
        canvas[idx + 2] = 245; canvas[idx + 3] = 255;
      } else if (isInner && y > 2 && y < size - 3) {
        canvas[idx] = 255;     canvas[idx + 1] = 255;
        canvas[idx + 2] = 255; canvas[idx + 3] = 255;
      } else {
        canvas[idx] = 66;      canvas[idx + 1] = 165;
        canvas[idx + 2] = 245; canvas[idx + 3] = 0;
      }
    }
  }

  return nativeImage.createFromBuffer(canvas, { width: size, height: size });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 580,
    minWidth: 380,
    minHeight: 400,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // 开发模式：从 Vite dev server 加载；生产模式：从构建产物加载
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const distPath = path.join(__dirname, '..', 'dist', 'index.html');
    if (fs.existsSync(distPath)) {
      mainWindow.loadFile(distPath);
    } else {
      mainWindow.loadURL('http://localhost:5173');
    }
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function setupTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('历史粘贴板');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '打开',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

// --- 剪贴板监听 ---

function checkClipboard() {
  // 检测图片
  const image = clipboard.readImage();
  if (!image.isEmpty()) {
    const pngBuffer = image.toPNG();
    // 用简单哈希去重
    const imageHash = simpleHash(pngBuffer);
    if (imageHash !== lastImageHash) {
      lastImageHash = imageHash;
      saveImageAndRecord(pngBuffer);
    }
    return;
  }

  // 检测文字
  const text = clipboard.readText();
  if (text && text !== lastText) {
    lastText = text;
    const item = db.addItem('text', text);
    notifyRenderer(item);
  }
}

function simpleHash(buffer) {
  let hash = 0;
  const len = Math.min(buffer.length, 4096); // 只取前 4KB 做哈希
  for (let i = 0; i < len; i++) {
    hash = ((hash << 5) - hash + buffer[i]) | 0;
  }
  return hash.toString(16);
}

function saveImageAndRecord(pngBuffer) {
  const imagesDir = db.getImagesDir();
  if (!fs.existsSync(imagesDir)) {
    fs.mkdirSync(imagesDir, { recursive: true });
  }

  // 生成文件名: YYYY-MM-DD_HHmmss_随机.png
  const now = new Date();
  const dateStr = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const rand = Math.random().toString(36).slice(2, 6);
  const filename = `${dateStr}_${rand}.png`;
  const filePath = path.join(imagesDir, filename);

  fs.writeFileSync(filePath, pngBuffer);
  const item = db.addItem('image', filePath);
  notifyRenderer(item);
}

function notifyRenderer(item) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('clipboard:newItem', item);
  }
}

// --- 到期清理 ---

function runCleanup() {
  const settings = db.getSettings();
  db.cleanExpired(settings.retentionDays);
}

// --- IPC 处理 ---

function setupIPC() {
  ipcMain.handle('db:getAll', (_event, search) => {
    return db.getAllItems(search);
  });

  ipcMain.handle('db:togglePin', (_event, id) => {
    db.togglePin(id);
  });

  ipcMain.handle('db:delete', (_event, id) => {
    db.deleteItem(id);
  });

  ipcMain.handle('db:copyToClipboard', (_event, id) => {
    const item = db.getItemById(id);
    if (!item) return;

    if (item.type === 'text') {
      clipboard.writeText(item.content);
    } else if (item.type === 'image') {
      try {
        if (fs.existsSync(item.content)) {
          const img = nativeImage.createFromPath(item.content);
          clipboard.writeImage(img);
        }
      } catch (_) { /* ignore */ }
    }
  });

  ipcMain.handle('db:getSettings', () => {
    return db.getSettings();
  });

  ipcMain.handle('db:saveSettings', (_event, settings) => {
    db.saveSettings(settings);
  });
}

// --- 应用生命周期 ---

app.whenReady().then(async () => {
  // 中文菜单栏
  const appMenu = Menu.buildFromTemplate([
    {
      label: '文件',
      submenu: [
        { label: '打开窗口', click: () => { mainWindow.show(); mainWindow.focus(); } },
        { type: 'separator' },
        { label: '退出', click: () => { isQuitting = true; app.quit(); } }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', role: 'undo' },
        { label: '重做', role: 'redo' },
        { type: 'separator' },
        { label: '剪切', role: 'cut' },
        { label: '复制', role: 'copy' },
        { label: '粘贴', role: 'paste' },
        { label: '全选', role: 'selectAll' }
      ]
    },
    {
      label: '查看',
      submenu: [
        { label: '重新加载', role: 'reload' },
        { label: '开发者工具', role: 'toggleDevTools' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        { label: '关于', click: () => {
          const { dialog } = require('electron');
          dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: '关于',
            message: '历史粘贴板 v1.0.0',
            detail: '自动记录复制文字和图片，随时找回历史内容。'
          });
        }}
      ]
    }
  ]);
  Menu.setApplicationMenu(appMenu);

  await db.initDatabase(app.getPath('userData'));
  setupIPC();
  createWindow();
  setupTray();

  // 启动时清理过期数据
  runCleanup();

  // 开始监听剪贴板（每 500ms）
  setInterval(checkClipboard, 500);

  // 每小时清理一次过期数据
  setInterval(runCleanup, 3600000);
});

app.on('window-all-closed', () => {
  // Windows 下不退出，留在托盘
});

app.on('before-quit', () => {
  isQuitting = true;
});
