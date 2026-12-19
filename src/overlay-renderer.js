let tasks = [];
let settings = {};

const overlayContentArea = document.getElementById('overlay-content-area');
const openMainBtn = document.getElementById('open-main-btn');
const closeOverlayBtn = document.getElementById('close-overlay-btn');

async function init() {
  tasks = await window.api.getTasks();
  settings = await window.api.getSettings();
  applyTheme();
  renderOverlay();

  window.api.onTasksUpdated((updatedTasks) => {
    tasks = updatedTasks;
    renderOverlay();
  });

  window.api.onSettingsUpdated((updatedSettings) => {
    settings = updatedSettings;
    applyTheme();
  });
}

function applyTheme() {
  if (settings.theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

function renderOverlay() {
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const todoTasks = tasks.filter(t => !t.completed);
  const completedTasks = tasks.filter(t => {
    if (!t.completed) return false;
    if (t.completedAt) {
      return new Date(t.completedAt) >= twentyFourHoursAgo;
    }
    return true;
  });

  let html = '';

  // To-Do Section
  html += `<div style="font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-bottom: 8px; margin-top: 4px;">To-Do (${todoTasks.length})</div>`;
  
  if (todoTasks.length === 0) {
    html += `<div style="font-size: 13px; color: var(--text-muted); padding: 8px 0; margin-bottom: 12px;">No pending tasks.</div>`;
  } else {
    html += `<div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 16px;">`;
    html += todoTasks.map(task => `
      <div class="overlay-task-card" data-id="${task.id}" style="padding: 10px 12px; display: flex; align-items: flex-start; gap: 10px; background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 6px;">
        <input type="checkbox" class="task-checkbox" style="width: 16px; height: 16px; margin-top: 2px; cursor: pointer;" onclick="toggleOverlayTask('${task.id}')">
        <div style="flex: 1; overflow: hidden;">
          <div style="font-size: 14px; font-weight: 500; color: var(--text-color); margin-bottom: 2px; word-break: break-word;">${escapeHtml(task.title)}</div>
          ${task.description ? `<div style="font-size: 12px; color: var(--text-muted); margin-bottom: 4px; word-break: break-word; line-height: 1.3;">${escapeHtml(task.description)}</div>` : ''}
          ${task.scheduledDate ? `<div style="font-size: 11px; color: var(--text-muted);">Due: ${task.scheduledDate}</div>` : ''}
        </div>
      </div>
    `).join('');
    html += `</div>`;
  }

  // Completed Section (Last 24 Hours)
  html += `<div style="font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); margin-bottom: 8px;">Completed (Last 24h) (${completedTasks.length})</div>`;
  
  if (completedTasks.length === 0) {
    html += `<div style="font-size: 13px; color: var(--text-muted); padding: 8px 0;">No completed tasks in the last 24 hours.</div>`;
  } else {
    html += `<div style="display: flex; flex-direction: column; gap: 8px;">`;
    html += completedTasks.map(task => `
      <div class="overlay-task-card completed" data-id="${task.id}" style="padding: 10px 12px; display: flex; align-items: flex-start; gap: 10px; background: var(--card-bg); border: 1px solid var(--border-color); border-radius: 6px; opacity: 0.5;">
        <input type="checkbox" class="task-checkbox" checked style="width: 16px; height: 16px; margin-top: 2px; cursor: pointer;" onclick="toggleOverlayTask('${task.id}')">
        <div style="flex: 1; overflow: hidden;">
          <div style="font-size: 14px; font-weight: 500; color: var(--text-color); text-decoration: line-through; margin-bottom: 2px; word-break: break-word;">${escapeHtml(task.title)}</div>
          ${task.description ? `<div style="font-size: 12px; color: var(--text-muted); text-decoration: line-through; margin-bottom: 4px; word-break: break-word; line-height: 1.3;">${escapeHtml(task.description)}</div>` : ''}
          ${task.scheduledDate ? `<div style="font-size: 11px; color: var(--text-muted);">Due: ${task.scheduledDate}</div>` : ''}
        </div>
      </div>
    `).join('');
    html += `</div>`;
  }

  overlayContentArea.innerHTML = html;
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

window.toggleOverlayTask = async function(id) {
  const task = tasks.find(t => t.id === id);
  if (task) {
    task.completed = !task.completed;
    if (task.completed) {
      task.completedAt = new Date().toISOString();
    } else {
      delete task.completedAt;
    }
    await window.api.saveTasks(tasks);
  }
};

openMainBtn.addEventListener('click', () => {
  window.api.openMainWindow();
});

closeOverlayBtn.addEventListener('click', () => {
  window.api.toggleOverlay();
});

init();
