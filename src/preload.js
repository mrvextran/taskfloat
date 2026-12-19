const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getTasks: () => ipcRenderer.invoke('get-tasks'),
  saveTasks: (tasks) => ipcRenderer.invoke('save-tasks', tasks),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  toggleOverlay: () => ipcRenderer.invoke('toggle-overlay'),
  openMainWindow: () => ipcRenderer.invoke('open-main-window'),
  signIn: (email, password) => ipcRenderer.invoke('auth-signin', { email, password }),
  signUp: (email, password) => ipcRenderer.invoke('auth-signup', { email, password }),
  signOut: () => ipcRenderer.invoke('auth-signout'),
  getUser: () => ipcRenderer.invoke('auth-get-user'),
  onTasksUpdated: (callback) => ipcRenderer.on('tasks-updated', (event, tasks) => callback(tasks)),
  onSettingsUpdated: (callback) => ipcRenderer.on('settings-updated', (event, settings) => callback(settings))
});
