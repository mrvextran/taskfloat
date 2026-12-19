const fs = require('fs');
const path = require('path');
const supabase = require('./supabase');

class Storage {
  constructor(userDataPath) {
    this.filePath = path.join(userDataPath, 'taskfloat-data.json');
    this.data = this.load();
    this.syncFromCloudIfNeeded();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          tasks: parsed.tasks || [],
          settings: {
            theme: 'light',
            autoStart: false,
            overlayBounds: null,
            opacity: 1.0,
            ...parsed.settings
          }
        };
      }
    } catch (e) {
      console.error('Error loading data:', e);
    }
    return {
      tasks: [
        {
          id: '1',
          title: 'Welcome to TaskFloat!',
          description: 'Your tasks. Always in sight. Click to complete or edit.',
          completed: false,
          scheduledDate: new Date().toISOString().split('T')[0],
          reminderTime: '',
          subtasks: [
            { id: 'sub-1', title: 'Explore the app features', completed: false }
          ],
          createdAt: new Date().toISOString()
        }
      ],
      settings: {
        theme: 'light',
        autoStart: false,
        overlayBounds: null,
        opacity: 1.0
      }
    };
  }

  save() {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error saving data:', e);
    }
  }

  getTasks() {
    return this.data.tasks;
  }

  async saveTasks(tasks) {
    this.data.tasks = tasks;
    this.save();

    if (supabase) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        for (const task of tasks) {
          await supabase.from('tasks').upsert({
            id: task.id,
            title: task.title,
            description: task.description,
            completed: task.completed,
            scheduled_date: task.scheduledDate || null,
            reminder_time: task.reminderTime || null,
            completed_at: task.completedAt || null,
            subtasks: task.subtasks || [],
            user_id: user ? user.id : null
          });
        }
      } catch (err) {
        console.error('Cloud sync error:', err);
      }
    }
  }

  async syncFromCloudIfNeeded() {
    if (supabase) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        const query = user 
          ? supabase.from('tasks').select('*').eq('user_id', user.id)
          : supabase.from('tasks').select('*');

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          this.data.tasks = data.map(t => ({
            id: t.id,
            title: t.title,
            description: t.description,
            completed: t.completed,
            scheduledDate: t.scheduled_date || '',
            reminderTime: t.reminder_time || '',
            completedAt: t.completed_at || null,
            subtasks: t.subtasks || [],
            createdAt: t.created_at || new Date().toISOString()
          }));
          this.save();
        }
      } catch (err) {
        console.error('Cloud fetch error:', err);
      }
    }
  }

  getSettings() {
    return this.data.settings;
  }

  saveSettings(settings) {
    this.data.settings = { ...this.data.settings, ...settings };
    this.save();
  }
}

module.exports = Storage;
