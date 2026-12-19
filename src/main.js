const { app, BrowserWindow, ipcMain, screen, Tray, Menu, Notification } = require('electron');
const path = require('path');
const Storage = require('./storage');

let mainWindow = null;
let overlayWindow = null;
let tray = null;
let storage = null;

function createWindow() {
  const userDataPath = app.getPath('userData');
  storage = new Storage(userDataPath);
  const settings = storage.getSettings();

  // 1. Create Main Window
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    minWidth: 700,
    minHeight: 500,
    title: 'TaskFloat',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // 2. Create Floating Overlay Window
  const savedBounds = settings.overlayBounds || {};
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth } = primaryDisplay.workAreaSize;

  const overlayWidth = 380;
  const overlayHeight = 600;
  const defaultX = screenWidth - overlayWidth - 30;
  const defaultY = 50;

  overlayWindow = new BrowserWindow({
    width: savedBounds.width || overlayWidth,
    height: savedBounds.height || overlayHeight,
    x: savedBounds.x !== undefined ? savedBounds.x : defaultX,
    y: savedBounds.y !== undefined ? savedBounds.y : defaultY,
    frame: false,
    transparent: false,
    backgroundColor: '#ffffff',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    opacity: settings.opacity !== undefined ? settings.opacity : 1.0,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  overlayWindow.loadFile(path.join(__dirname, 'overlay.html'));

  overlayWindow.on('moved', () => {
    saveOverlayBounds();
  });
  overlayWindow.on('resized', () => {
    saveOverlayBounds();
  });

  setupTray();
  setupReminderChecker();

  app.setLoginItemSettings({
    openAtLogin: settings.autoStart,
    path: process.execPath
  });
}

function saveOverlayBounds() {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    const bounds = overlayWindow.getBounds();
    storage.saveSettings({ overlayBounds: bounds });
  }
}

function setupTray() {
  try {
    tray = new Tray(path.join(__dirname, 'assets', 'icon.ico'));
  } catch (e) {
    try {
      tray = new Tray(nativeImage.createEmpty());
    } catch (err) {}
  }

  if (tray) {
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Open TaskFloat', click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } } },
      { label: 'Toggle Floating Overlay', click: () => {
        if (overlayWindow) {
          if (overlayWindow.isVisible()) overlayWindow.hide();
          else overlayWindow.show();
        }
      }},
      { type: 'separator' },
      { label: 'Quit TaskFloat', click: () => { app.quit(); } }
    ]);
    tray.setToolTip('TaskFloat - Your tasks. Always in sight.');
    tray.setContextMenu(contextMenu);
    tray.on('click', () => {
      if (mainWindow) {
        if (mainWindow.isVisible()) {
          mainWindow.focus();
        } else {
          mainWindow.show();
        }
      }
    });
  }
}

// IPC Handlers
ipcMain.handle('get-tasks', () => {
  return storage.getTasks();
});

ipcMain.handle('save-tasks', (event, tasks) => {
  storage.saveTasks(tasks);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tasks-updated', tasks);
  }
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('tasks-updated', tasks);
  }
  return true;
});

ipcMain.handle('get-settings', () => {
  return storage.getSettings();
});

ipcMain.handle('save-settings', (event, newSettings) => {
  storage.saveSettings(newSettings);
  const updated = storage.getSettings();

  if (newSettings.autoStart !== undefined) {
    app.setLoginItemSettings({
      openAtLogin: updated.autoStart,
      path: process.execPath
    });
  }

  if (newSettings.opacity !== undefined && overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.setOpacity(updated.opacity);
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('settings-updated', updated);
  }
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('settings-updated', updated);
  }
  return true;
});

ipcMain.handle('toggle-overlay', () => {
  if (overlayWindow) {
    if (overlayWindow.isVisible()) {
      overlayWindow.hide();
    } else {
      overlayWindow.show();
    }
  }
});

ipcMain.handle('open-main-window', () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
});

ipcMain.handle('auth-signin', async (event, { email, password }) => {
  const supabase = require('./supabase');
  if (!supabase) return { error: { message: 'Supabase not configured in src/supabase.js' } };
  return await supabase.auth.signInWithPassword({ email, password });
});

ipcMain.handle('auth-signup', async (event, { email, password }) => {
  const supabase = require('./supabase');
  if (!supabase) return { error: { message: 'Supabase not configured in src/supabase.js' } };
  return await supabase.auth.signUp({ email, password });
});

ipcMain.handle('auth-signout', async () => {
  const supabase = require('./supabase');
  if (!supabase) return { error: { message: 'Supabase not configured' } };
  return await supabase.auth.signOut();
});

ipcMain.handle('auth-get-user', async () => {
  const supabase = require('./supabase');
  if (!supabase) return { user: null };
  const { data: { user } } = await supabase.auth.getUser();
  return { user };
});

let notifiedTaskIds = new Set();
function setupReminderChecker() {
  setInterval(() => {
    const tasks = storage.getTasks();
    const now = new Date();
    
    tasks.forEach(task => {
      if (!task.completed && task.reminderTime && !notifiedTaskIds.has(task.id)) {
        const reminderDate = new Date(task.reminderTime);
        if (!isNaN(reminderDate.getTime()) && now >= reminderDate) {
          try {
            new Notification({
              title: 'Task Reminder: ' + task.title,
              body: task.description || 'Scheduled task time has arrived!',
            }).show();
          } catch (err) {
            console.error('Notification error:', err);
          }
          notifiedTaskIds.add(task.id);
        }
      }
    });
  }, 30000);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
