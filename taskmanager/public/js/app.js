/* ═══════════════════════════════════════
   TASKFLOW — Frontend App JS
═══════════════════════════════════════ */

const API = '';
let token = localStorage.getItem('token');
let currentUser = JSON.parse(localStorage.getItem('user') || 'null');
let allTasks = [];
let currentFilter = 'all';
let currentPriority = 'all';
let deleteTaskId = null;
let socket;

// ── INIT ──────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  if (token && currentUser) {
    showApp();
  }
});

// ── SOCKET.IO ─────────────────────────────────────
function initSocket() {
  socket = io();
  socket.emit('join', currentUser.id);
  socket.on('task_updated', () => {
    loadTasks();
    loadStats();
  });
}

// ── AUTH TABS ─────────────────────────────────────
function switchTab(tab) {
  document.getElementById('loginForm').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'block' : 'none';
  document.getElementById('loginTab').classList.toggle('active', tab === 'login');
  document.getElementById('registerTab').classList.toggle('active', tab === 'register');
  document.getElementById('loginError').textContent = '';
  document.getElementById('registerError').textContent = '';
}

// ── LOGIN ─────────────────────────────────────────
async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errEl = document.getElementById('loginError');
  const btn = document.getElementById('loginBtnText');

  if (!email || !password) { errEl.textContent = 'Please fill all fields.'; return; }

  btn.textContent = 'Logging in...';
  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!data.success) { errEl.textContent = data.error; return; }
    saveAuth(data.token, data.user);
    showApp();
  } catch { errEl.textContent = 'Network error. Is the server running?'; }
  finally { btn.textContent = 'Login →'; }
}

// ── REGISTER ──────────────────────────────────────
async function register() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const errEl = document.getElementById('registerError');
  const btn = document.getElementById('regBtnText');

  if (!name || !email || !password) { errEl.textContent = 'Please fill all fields.'; return; }

  btn.textContent = 'Creating account...';
  try {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!data.success) { errEl.textContent = data.error; return; }
    saveAuth(data.token, data.user);
    showApp();
  } catch { errEl.textContent = 'Network error. Is the server running?'; }
  finally { btn.textContent = 'Create Account →'; }
}

// ── SAVE AUTH ─────────────────────────────────────
function saveAuth(t, user) {
  token = t;
  currentUser = user;
  localStorage.setItem('token', t);
  localStorage.setItem('user', JSON.stringify(user));
}

// ── LOGOUT ────────────────────────────────────────
function logout() {
  token = null; currentUser = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  document.getElementById('appScreen').style.display = 'none';
  document.getElementById('authScreen').style.display = 'flex';
  if (socket) socket.disconnect();
}

// ── SHOW APP ──────────────────────────────────────
function showApp() {
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('appScreen').style.display = 'flex';
  document.getElementById('userAvatar').textContent = currentUser.avatar || '😊';
  document.getElementById('userName').textContent = currentUser.name;
  document.getElementById('userEmail').textContent = currentUser.email;
  initSocket();
  loadTasks();
  loadStats();
}

// ── API HELPER ────────────────────────────────────
async function api(method, path, body) {
  const res = await fetch(`${API}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (res.status === 401) { logout(); return; }
  return data;
}

// ── LOAD TASKS ────────────────────────────────────
async function loadTasks() {
  let url = '/tasks?';
  if (currentFilter !== 'all') url += `status=${currentFilter}&`;
  if (currentPriority !== 'all') url += `priority=${currentPriority}&`;
  const search = document.getElementById('searchInput')?.value.trim();
  if (search) url += `search=${encodeURIComponent(search)}&`;

  try {
    const data = await api('GET', url);
    if (!data) return;
    allTasks = data.data || [];
    renderKanban(allTasks);
  } catch {}
}

// ── LOAD STATS ────────────────────────────────────
async function loadStats() {
  try {
    const data = await api('GET', '/tasks/stats');
    if (!data?.data) return;
    const s = data.data;
    document.getElementById('statTotal').textContent = s.total || 0;
    document.getElementById('statTodo').textContent = s.todo || 0;
    document.getElementById('statInprogress').textContent = s.inprogress || 0;
    document.getElementById('statDone').textContent = s.done || 0;
    document.getElementById('statOverdue').textContent = s.overdue || 0;
    document.getElementById('badge-all').textContent = s.total || 0;
    document.getElementById('badge-todo').textContent = s.todo || 0;
    document.getElementById('badge-inprogress').textContent = s.inprogress || 0;
    document.getElementById('badge-done').textContent = s.done || 0;
  } catch {}
}

// ── RENDER KANBAN ─────────────────────────────────
function renderKanban(tasks) {
  const cols = { todo: [], inprogress: [], done: [] };
  tasks.forEach(t => { if (cols[t.status]) cols[t.status].push(t); });

  document.getElementById('colTodo').textContent = cols.todo.length;
  document.getElementById('colInprogress').textContent = cols.inprogress.length;
  document.getElementById('colDone').textContent = cols.done.length;

  renderCol('colTodoCards', cols.todo);
  renderCol('colInprogressCards', cols.inprogress);
  renderCol('colDoneCards', cols.done);
}

function renderCol(colId, tasks) {
  const el = document.getElementById(colId);
  if (!tasks.length) {
    el.innerHTML = `<div class="empty-col">No tasks here</div>`;
    return;
  }
  el.innerHTML = tasks.map(t => taskCard(t)).join('');
}

function taskCard(t) {
  const isOverdue = t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done';
  const dueLabel = t.due_date ? new Date(t.due_date).toLocaleDateString('en-US', { month:'short', day:'numeric' }) : '';
  return `
    <div class="task-card ${t.status === 'done' ? 'done-card' : ''}" id="task-${t.id}">
      <div class="task-priority-bar priority-${t.priority}"></div>
      <div class="task-header">
        <div class="task-title">${escHtml(t.title)}</div>
        <div class="task-actions">
          <button class="task-btn" onclick="editTask(${t.id})" title="Edit">✏️</button>
          <button class="task-btn del" onclick="deleteTask(${t.id})" title="Delete">🗑️</button>
        </div>
      </div>
      ${t.description ? `<p class="task-desc">${escHtml(t.description)}</p>` : ''}
      <div class="task-footer">
        <span class="task-priority badge-${t.priority}">${t.priority}</span>
        ${dueLabel ? `<span class="task-due ${isOverdue ? 'overdue' : ''}">📅 ${dueLabel}${isOverdue ? ' ⚠️' : ''}</span>` : ''}
        <select class="task-status-select" onchange="updateStatus(${t.id}, this.value)">
          <option value="todo" ${t.status==='todo'?'selected':''}>⭕ To Do</option>
          <option value="inprogress" ${t.status==='inprogress'?'selected':''}>🔄 In Progress</option>
          <option value="done" ${t.status==='done'?'selected':''}>✅ Done</option>
        </select>
      </div>
    </div>
  `;
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── FILTERS ───────────────────────────────────────
function filterTasks(filter) {
  currentFilter = filter;
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelector(`[data-filter="${filter}"]`)?.classList.add('active');
  const titles = { all:'All Tasks', todo:'To Do', inprogress:'In Progress', done:'Done' };
  document.getElementById('sectionTitle').textContent = titles[filter] || 'Tasks';
  loadTasks();
}

function filterPriority(p) {
  currentPriority = p;
  document.getElementById('priorityFilter').value = p;
  loadTasks();
}

function applyFilters() {
  currentPriority = document.getElementById('priorityFilter').value;
  loadTasks();
}

let searchTimeout;
function searchTasks() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(loadTasks, 350);
}

// ── MODAL ─────────────────────────────────────────
function openModal(task = null) {
  document.getElementById('taskModal').style.display = 'flex';
  document.getElementById('taskError').textContent = '';
  if (task) {
    document.getElementById('modalTitle').textContent = 'Edit Task';
    document.getElementById('saveBtnText').textContent = 'Update Task';
    document.getElementById('taskId').value = task.id;
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDesc').value = task.description || '';
    document.getElementById('taskStatus').value = task.status;
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskDueDate').value = task.due_date ? task.due_date.split('T')[0] : '';
  } else {
    document.getElementById('modalTitle').textContent = 'New Task';
    document.getElementById('saveBtnText').textContent = 'Save Task';
    document.getElementById('taskId').value = '';
    document.getElementById('taskTitle').value = '';
    document.getElementById('taskDesc').value = '';
    document.getElementById('taskStatus').value = 'todo';
    document.getElementById('taskPriority').value = 'medium';
    document.getElementById('taskDueDate').value = '';
  }
  document.getElementById('taskTitle').focus();
}

function closeModal() {
  document.getElementById('taskModal').style.display = 'none';
}

// ── SAVE TASK ─────────────────────────────────────
async function saveTask() {
  const id = document.getElementById('taskId').value;
  const title = document.getElementById('taskTitle').value.trim();
  const errEl = document.getElementById('taskError');
  const btn = document.getElementById('saveBtnText');

  if (!title) { errEl.textContent = 'Title is required.'; return; }

  const body = {
    title,
    description: document.getElementById('taskDesc').value.trim(),
    status: document.getElementById('taskStatus').value,
    priority: document.getElementById('taskPriority').value,
    due_date: document.getElementById('taskDueDate').value || null
  };

  btn.textContent = 'Saving...';
  try {
    const data = id
      ? await api('PUT', `/tasks/${id}`, body)
      : await api('POST', '/tasks', body);

    if (!data?.success) { errEl.textContent = data?.error || 'Failed to save.'; return; }
    closeModal();
    loadTasks();
    loadStats();
    showToast(id ? 'Task updated!' : 'Task created!', 'success');
  } catch { errEl.textContent = 'Network error.'; }
  finally { btn.textContent = id ? 'Update Task' : 'Save Task'; }
}

// ── EDIT TASK ─────────────────────────────────────
function editTask(id) {
  const task = allTasks.find(t => t.id === id);
  if (task) openModal(task);
}

// ── UPDATE STATUS ─────────────────────────────────
async function updateStatus(id, status) {
  try {
    await api('PATCH', `/tasks/${id}/status`, { status });
    loadTasks();
    loadStats();
    showToast('Status updated!', 'success');
  } catch {}
}

// ── DELETE TASK ───────────────────────────────────
function deleteTask(id) {
  deleteTaskId = id;
  document.getElementById('deleteModal').style.display = 'flex';
}

function closeDeleteModal() {
  document.getElementById('deleteModal').style.display = 'none';
  deleteTaskId = null;
}

async function confirmDelete() {
  if (!deleteTaskId) return;
  try {
    await api('DELETE', `/tasks/${deleteTaskId}`);
    closeDeleteModal();
    loadTasks();
    loadStats();
    showToast('Task deleted!', 'success');
  } catch {}
}

// ── TOAST ─────────────────────────────────────────
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), 3000);
}

// ── SIDEBAR TOGGLE ────────────────────────────────
function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const mc = document.getElementById('mainContent');
  if (window.innerWidth <= 900) {
    sb.classList.toggle('open');
  } else {
    sb.classList.toggle('hidden');
    mc.classList.toggle('full');
  }
}

// ── KEYBOARD SHORTCUTS ────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    closeDeleteModal();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    document.getElementById('searchInput')?.focus();
  }
});
