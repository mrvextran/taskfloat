let tasks = [];
let settings = {};
let currentFilter = 'all';
let searchQuery = '';
let currentSubtasks = [];

// DOM Elements
const taskListEl = document.getElementById('task-list');
const viewTitleEl = document.getElementById('view-title');
const searchInput = document.getElementById('search-input');
const newTaskBtn = document.getElementById('new-task-btn');
const toggleOverlayBtn = document.getElementById('toggle-overlay-btn');
const settingsToggleOverlay = document.getElementById('settings-toggle-overlay');

// Modal Elements
const taskModal = document.getElementById('task-modal');
const modalTitle = document.getElementById('modal-title');
const taskForm = document.getElementById('task-form');
const taskIdInput = document.getElementById('task-id');
const taskTitleInput = document.getElementById('task-title-input');
const taskDescInput = document.getElementById('task-desc-input');
const taskDateInput = document.getElementById('task-date-input');
const taskReminderInput = document.getElementById('task-reminder-input');
const subtasksContainer = document.getElementById('subtasks-container');
const newSubtaskInput = document.getElementById('new-subtask-input');
const addSubtaskBtn = document.getElementById('add-subtask-btn');
const modalCancel = document.getElementById('modal-cancel');

// Navigation Elements
const navItems = document.querySelectorAll('.nav-item');
const viewTasks = document.getElementById('view-tasks');
const viewSettings = document.getElementById('view-settings');

// Settings Elements
const autostartToggle = document.getElementById('autostart-toggle');
const opacitySlider = document.getElementById('opacity-slider');
const opacityValue = document.getElementById('opacity-value');

// Auth Elements
const authLoggedOut = document.getElementById('auth-logged-out');
const authLoggedIn = document.getElementById('auth-logged-in');
const authEmailInput = document.getElementById('auth-email');
const authPasswordInput = document.getElementById('auth-password');
const authSigninBtn = document.getElementById('auth-signin-btn');
const authSignupBtn = document.getElementById('auth-signup-btn');
const authSignoutBtn = document.getElementById('auth-signout-btn');
const authUserEmail = document.getElementById('auth-user-email');
const authMessage = document.getElementById('auth-message');

async function init() {
  tasks = await window.api.getTasks();
  settings = await window.api.getSettings();
  
  applySettings();
  renderTasks();
  await checkAuthStatus();

  window.api.onTasksUpdated((updatedTasks) => {
    tasks = updatedTasks;
    renderTasks();
  });

  window.api.onSettingsUpdated((updatedSettings) => {
    settings = updatedSettings;
    applySettings();
  });
}

function applySettings() {
  autostartToggle.checked = !!settings.autoStart;

  const opacity = settings.opacity !== undefined ? settings.opacity : 1.0;
  if (opacitySlider) opacitySlider.value = opacity;
  if (opacityValue) opacityValue.textContent = Math.round(opacity * 100) + '%';
}

async function checkAuthStatus() {
  if (window.api.getUser) {
    const res = await window.api.getUser();
    if (res && res.user) {
      if (authLoggedOut) authLoggedOut.style.display = 'none';
      if (authLoggedIn) authLoggedIn.style.display = 'block';
      if (authUserEmail) authUserEmail.textContent = res.user.email;
    } else {
      if (authLoggedOut) authLoggedOut.style.display = 'block';
      if (authLoggedIn) authLoggedIn.style.display = 'none';
      
      const settingsNav = document.querySelector('.nav-item[data-view="settings"]');
      if (settingsNav) settingsNav.click();
    }
  }
}

if (authSigninBtn) {
  authSigninBtn.addEventListener('click', async () => {
    const email = authEmailInput.value.trim();
    const password = authPasswordInput.value.trim();
    if (!email || !password) {
      authMessage.textContent = 'Please enter email and password.';
      return;
    }
    authMessage.textContent = 'Signing in...';
    const res = await window.api.signIn(email, password);
    if (res.error) {
      authMessage.textContent = res.error.message;
    } else {
      authMessage.textContent = 'Signed in successfully!';
      await checkAuthStatus();
      tasks = await window.api.getTasks();
      renderTasks();
    }
  });
}

if (authSignupBtn) {
  authSignupBtn.addEventListener('click', async () => {
    const email = authEmailInput.value.trim();
    const password = authPasswordInput.value.trim();
    if (!email || !password) {
      authMessage.textContent = 'Please enter email and password.';
      return;
    }
    authMessage.textContent = 'Signing up...';
    const res = await window.api.signUp(email, password);
    if (res.error) {
      authMessage.textContent = res.error.message;
    } else {
      authMessage.textContent = 'Account created! Check your email to confirm or sign in.';
    }
  });
}

if (authSignoutBtn) {
  authSignoutBtn.addEventListener('click', async () => {
    await window.api.signOut();
    authMessage.textContent = 'Signed out.';
    await checkAuthStatus();
  });
}

function renderSubtasksModalList() {
  if (!subtasksContainer) return;
  if (currentSubtasks.length === 0) {
    subtasksContainer.innerHTML = `<div style="font-size: 12px; color: var(--text-muted);">No subtasks added yet.</div>`;
    return;
  }
  subtasksContainer.innerHTML = currentSubtasks.map((sub, idx) => `
    <div style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-color); border: 1px solid var(--border-color); border-radius: 6px; padding: 6px 10px;">
      <span style="font-size: 13px; color: var(--text-color);">${escapeHtml(sub.title)}</span>
      <button type="button" class="icon-btn delete" onclick="removeSubtaskModal(${idx})" title="Remove">Remove</button>
    </div>
  `).join('');
}

window.removeSubtaskModal = function(idx) {
  currentSubtasks.splice(idx, 1);
  renderSubtasksModalList();
};

if (addSubtaskBtn) {
  addSubtaskBtn.addEventListener('click', () => {
    const val = newSubtaskInput.value.trim();
    if (!val) return;
    currentSubtasks.push({
      id: 'sub-' + Date.now() + Math.random().toString(36).substr(2, 4),
      title: val,
      completed: false
    });
    newSubtaskInput.value = '';
    renderSubtasksModalList();
  });
}

function renderTasks() {
  const todayStr = new Date().toISOString().split('T')[0];
  
  let filtered = tasks.filter(task => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchTitle = task.title && task.title.toLowerCase().includes(q);
      const matchDesc = task.description && task.description.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc) return false;
    }

    if (currentFilter === 'all') {
      return !task.completed;
    } else if (currentFilter === 'today') {
      return !task.completed && task.scheduledDate === todayStr;
    } else if (currentFilter === 'upcoming') {
      return !task.completed && task.scheduledDate > todayStr;
    } else if (currentFilter === 'completed') {
      return task.completed;
    }
    return true;
  });

  if (filtered.length === 0) {
    taskListEl.innerHTML = `<div class="empty-state">No tasks found.</div>`;
    return;
  }

  taskListEl.innerHTML = filtered.map(task => {
    const subtasksHtml = (task.subtasks && task.subtasks.length > 0) ? `
      <div style="margin-top: 10px; display: flex; flex-direction: column; gap: 6px; padding-left: 8px; border-left: 2px solid var(--border-color);">
        ${task.subtasks.map(sub => `
          <div style="display: flex; align-items: center; gap: 8px; font-size: 13px;">
            <input type="checkbox" class="task-checkbox" ${sub.completed ? 'checked' : ''} onclick="toggleSubtask('${task.id}', '${sub.id}')" style="width: 14px; height: 14px;">
            <span style="${sub.completed ? 'text-decoration: line-through; color: var(--text-muted);' : ''}">${escapeHtml(sub.title)}</span>
          </div>
        `).join('')}
      </div>
    ` : '';

    return `
      <div class="task-card ${task.completed ? 'completed' : ''}" data-id="${task.id}">
        <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} onclick="toggleTask('${task.id}')">
        <div class="task-details">
          <div class="task-title">${escapeHtml(task.title)}</div>
          ${task.description ? `<div class="task-desc">${escapeHtml(task.description)}</div>` : ''}
          ${subtasksHtml}
          <div class="task-meta" style="margin-top: 8px;">
            ${task.scheduledDate ? `<div class="task-date">Due: ${task.scheduledDate}</div>` : ''}
            ${task.reminderTime ? `<div class="task-date">Reminder: ${task.reminderTime.replace('T', ' ')}</div>` : ''}
          </div>
        </div>
        <div class="task-actions">
          <button class="icon-btn" onclick="editTaskModal('${task.id}')" title="Edit">Edit</button>
          <button class="icon-btn delete" onclick="deleteTask('${task.id}')" title="Delete">Delete</button>
        </div>
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

window.toggleTask = async function(id) {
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

window.toggleSubtask = async function(taskId, subtaskId) {
  const task = tasks.find(t => t.id === taskId);
  if (task && task.subtasks) {
    const sub = task.subtasks.find(s => s.id === subtaskId);
    if (sub) {
      sub.completed = !sub.completed;
      await window.api.saveTasks(tasks);
    }
  }
};

window.deleteTask = async function(id) {
  tasks = tasks.filter(t => t.id !== id);
  await window.api.saveTasks(tasks);
};

window.editTaskModal = function(id) {
  const task = tasks.find(t => t.id === id);
  if (task) {
    modalTitle.textContent = 'Edit Task';
    taskIdInput.value = task.id;
    taskTitleInput.value = task.title;
    taskDescInput.value = task.description || '';
    taskDateInput.value = task.scheduledDate || '';
    taskReminderInput.value = task.reminderTime || '';
    currentSubtasks = task.subtasks ? JSON.parse(JSON.stringify(task.subtasks)) : [];
    renderSubtasksModalList();
    taskModal.classList.add('open');
  }
};

newTaskBtn.addEventListener('click', () => {
  modalTitle.textContent = 'Create New Task';
  taskIdInput.value = '';
  taskTitleInput.value = '';
  taskDescInput.value = '';
  taskDateInput.value = new Date().toISOString().split('T')[0];
  taskReminderInput.value = '';
  currentSubtasks = [];
  renderSubtasksModalList();
  taskModal.classList.add('open');
});

modalCancel.addEventListener('click', () => {
  taskModal.classList.remove('open');
});

taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = taskIdInput.value;
  const title = taskTitleInput.value.trim();
  const description = taskDescInput.value.trim();
  const scheduledDate = taskDateInput.value;
  const reminderTime = taskReminderInput.value;

  if (!title) return;

  if (id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
      task.title = title;
      task.description = description;
      task.scheduledDate = scheduledDate;
      task.reminderTime = reminderTime;
      task.subtasks = [...currentSubtasks];
    }
  } else {
    const newTask = {
      id: Date.now().toString(),
      title,
      description,
      completed: false,
      scheduledDate,
      reminderTime,
      subtasks: [...currentSubtasks],
      createdAt: new Date().toISOString()
    };
    tasks.push(newTask);
  }

  await window.api.saveTasks(tasks);
  taskModal.classList.remove('open');
});

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderTasks();
});

navItems.forEach(item => {
  item.addEventListener('click', () => {
    const view = item.getAttribute('data-view');
    const filter = item.getAttribute('data-filter');

    navItems.forEach(nav => nav.classList.remove('active'));
    item.classList.add('active');

    if (view === 'tasks') {
      viewTasks.style.display = 'flex';
      viewSettings.style.display = 'none';
      currentFilter = filter;
      
      const titles = {
        all: 'All Tasks',
        today: 'Due Today',
        upcoming: 'Upcoming Tasks',
        completed: 'Completed Tasks'
      };
      viewTitleEl.textContent = titles[filter] || 'Tasks';
      renderTasks();
    } else if (view === 'settings') {
      viewTasks.style.display = 'none';
      viewSettings.style.display = 'flex';
    }
  });
});

toggleOverlayBtn.addEventListener('click', () => {
  window.api.toggleOverlay();
});

settingsToggleOverlay.addEventListener('click', () => {
  window.api.toggleOverlay();
});

autostartToggle.addEventListener('change', async (e) => {
  const autoStart = e.target.checked;
  settings.autoStart = autoStart;
  await window.api.saveSettings({ autoStart });
});

if (opacitySlider) {
  opacitySlider.addEventListener('input', async (e) => {
    const opacity = parseFloat(e.target.value);
    opacityValue.textContent = Math.round(opacity * 100) + '%';
    settings.opacity = opacity;
    await window.api.saveSettings({ opacity });
  });
}

init();
