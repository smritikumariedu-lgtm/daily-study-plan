// ── Auth Guard ──────────────────────────────────────────────
const session = JSON.parse(localStorage.getItem('st_session') || 'null');
if (!session) window.location.replace('index.html');

// ── State ────────────────────────────────────────────────────
let assignments = [];
let currentFilter = 'all';
let deleteTargetId = null;
const STORE_KEY = `st_data_${session?.username}`;

// ── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('sidebarName').textContent = session.name;
  document.getElementById('sidebarUser').textContent = `@${session.username}`;
  document.getElementById('dateDisplay').textContent = new Date().toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  loadData();
  renderCards();
  updateAiTracker();
  updateNotifBadge();
});

// ── Data Persistence ─────────────────────────────────────────
function loadData() {
  assignments = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
}

function saveData() {
  localStorage.setItem(STORE_KEY, JSON.stringify(assignments));
}

// ── File State ────────────────────────────────────────────────
let pendingFile = null; // { name, size, type, data (base64) }

function handleFileSelect(input) {
  const file = input.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('❌ File too large! Max 5MB allowed.', 'bg-red-500'); input.value = ''; return; }
  const reader = new FileReader();
  reader.onload = e => {
    pendingFile = { name: file.name, size: file.size, type: file.type, data: e.target.result };
    showFilePreview(pendingFile);
  };
  reader.readAsDataURL(file);
}

function dropFile(e) {
  e.preventDefault();
  dragLeave(e);
  const file = e.dataTransfer.files[0];
  if (!file) return;
  const fakeInput = { files: [file] };
  handleFileSelect(fakeInput);
}

function dragOver(e) {
  e.preventDefault();
  document.getElementById('dropZone').classList.add('border-purple-400', 'bg-purple-50');
}

function dragLeave(e) {
  document.getElementById('dropZone').classList.remove('border-purple-400', 'bg-purple-50');
}

function showFilePreview(f) {
  const icons = {
    pdf:  { icon: 'fa-file-pdf',        bg: 'bg-red-100',    color: 'text-red-500' },
    doc:  { icon: 'fa-file-word',       bg: 'bg-blue-100',   color: 'text-blue-500' },
    docx: { icon: 'fa-file-word',       bg: 'bg-blue-100',   color: 'text-blue-500' },
    ppt:  { icon: 'fa-file-powerpoint', bg: 'bg-orange-100', color: 'text-orange-500' },
    pptx: { icon: 'fa-file-powerpoint', bg: 'bg-orange-100', color: 'text-orange-500' },
    xls:  { icon: 'fa-file-excel',      bg: 'bg-green-100',  color: 'text-green-500' },
    xlsx: { icon: 'fa-file-excel',      bg: 'bg-green-100',  color: 'text-green-500' },
    txt:  { icon: 'fa-file-alt',        bg: 'bg-gray-100',   color: 'text-gray-500' },
    png:  { icon: 'fa-file-image',      bg: 'bg-pink-100',   color: 'text-pink-500' },
    jpg:  { icon: 'fa-file-image',      bg: 'bg-pink-100',   color: 'text-pink-500' },
    jpeg: { icon: 'fa-file-image',      bg: 'bg-pink-100',   color: 'text-pink-500' },
    gif:  { icon: 'fa-file-image',      bg: 'bg-pink-100',   color: 'text-pink-500' },
  };
  const ext = f.name.split('.').pop().toLowerCase();
  const style = icons[ext] || { icon: 'fa-file', bg: 'bg-gray-100', color: 'text-gray-500' };
  document.getElementById('fileIcon').className = `w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${style.bg}`;
  document.getElementById('fileIcon').innerHTML = `<i class="fas ${style.icon} ${style.color}"></i>`;
  document.getElementById('fileName').textContent = f.name;
  document.getElementById('fileSize').textContent = f.size < 1024 ? `${f.size} B` : f.size < 1024*1024 ? `${(f.size/1024).toFixed(1)} KB` : `${(f.size/1024/1024).toFixed(1)} MB`;
  document.getElementById('filePreview').classList.remove('hidden');
}

function clearFile() {
  pendingFile = null;
  document.getElementById('fFile').value = '';
  document.getElementById('filePreview').classList.add('hidden');
}

function getFileIcon(ext) {
  const map = { pdf:'fa-file-pdf text-red-500', doc:'fa-file-word text-blue-500', docx:'fa-file-word text-blue-500', ppt:'fa-file-powerpoint text-orange-500', pptx:'fa-file-powerpoint text-orange-500', xls:'fa-file-excel text-green-500', xlsx:'fa-file-excel text-green-500', txt:'fa-file-alt text-gray-500', png:'fa-file-image text-pink-500', jpg:'fa-file-image text-pink-500', jpeg:'fa-file-image text-pink-500', gif:'fa-file-image text-pink-500' };
  return map[ext] || 'fa-file text-gray-400';
}

function downloadFile(id) {
  const item = assignments.find(a => a.id === id);
  if (!item?.file) return;
  const a = document.createElement('a');
  a.href = item.file.data;
  a.download = item.file.name;
  a.click();
}

function removeFile(id) {
  const item = assignments.find(a => a.id === id);
  if (!item) return;
  item.file = null;
  saveData();
  renderCards();
  showToast('File removed.', 'bg-gray-500');
}

function previewFile(id) {
  const item = assignments.find(a => a.id === id);
  if (!item?.file) return;
  const isImage = item.file.type.startsWith('image/');
  const isPdf = item.file.type === 'application/pdf';
  if (isImage || isPdf) {
    window.open(item.file.data, '_blank');
  } else {
    downloadFile(id);
  }
}

// ── CRUD ─────────────────────────────────────────────────────
function saveAssignment(e) {
  e.preventDefault();
  const id = document.getElementById('editId').value;
  const priority = document.querySelector('input[name="priority"]:checked')?.value || 'Medium';

  const item = {
    id: id || Date.now().toString(),
    title: document.getElementById('fTitle').value.trim(),
    subject: document.getElementById('fSubject').value.trim(),
    due: document.getElementById('fDue').value,
    priority,
    desc: document.getElementById('fDesc').value.trim(),
    status: 'Pending',
    createdAt: new Date().toISOString(),
    file: pendingFile
  };

  if (id) {
    const idx = assignments.findIndex(a => a.id === id);
    item.status = assignments[idx].status;
    item.createdAt = assignments[idx].createdAt;
    // Keep old file if no new file selected
    if (!pendingFile) item.file = assignments[idx].file || null;
    assignments[idx] = item;
    showToast('Assignment updated!', 'bg-indigo-500');
  } else {
    assignments.unshift(item);
    showToast('Assignment added!', 'bg-emerald-500');
  }

  saveData();
  closeFormModal();
  renderCards();
  updateAiTracker();
  updateNotifBadge();
}

function toggleStatus(id) {
  const item = assignments.find(a => a.id === id);
  if (!item) return;
  item.status = item.status === 'Pending' ? 'Done' : 'Pending';
  saveData();
  renderCards();
  updateAiTracker();
  updateNotifBadge();
  showToast(item.status === 'Done' ? '✅ Marked as Done!' : '🔄 Marked as Pending', item.status === 'Done' ? 'bg-emerald-500' : 'bg-amber-500');
}

function openDeleteModal(id) {
  deleteTargetId = id;
  document.getElementById('deleteModal').classList.remove('hidden');
}

function closeDeleteModal() {
  deleteTargetId = null;
  document.getElementById('deleteModal').classList.add('hidden');
}

function confirmDelete() {
  assignments = assignments.filter(a => a.id !== deleteTargetId);
  saveData();
  closeDeleteModal();
  renderCards();
  updateAiTracker();
  updateNotifBadge();
  showToast('Assignment deleted.', 'bg-red-500');
}

// ── Modal ─────────────────────────────────────────────────────
function openAddModal() {
  document.getElementById('modalTitle').textContent = '➕ Add New Assignment';
  document.getElementById('assignmentForm').reset();
  document.getElementById('editId').value = '';
  document.querySelector('input[name="priority"][value="Medium"]').checked = true;
  pendingFile = null;
  document.getElementById('filePreview').classList.add('hidden');
  document.getElementById('formModal').classList.remove('hidden');
}

function openEditModal(id) {
  const item = assignments.find(a => a.id === id);
  if (!item) return;
  document.getElementById('modalTitle').textContent = '✏️ Edit Assignment';
  document.getElementById('editId').value = item.id;
  document.getElementById('fTitle').value = item.title;
  document.getElementById('fSubject').value = item.subject;
  document.getElementById('fDue').value = item.due;
  document.getElementById('fDesc').value = item.desc;
  document.querySelector(`input[name="priority"][value="${item.priority}"]`).checked = true;
  // Load existing file
  pendingFile = null;
  if (item.file) {
    pendingFile = item.file;
    showFilePreview(item.file);
  } else {
    document.getElementById('filePreview').classList.add('hidden');
  }
  document.getElementById('formModal').classList.remove('hidden');
}

function closeFormModal() {
  document.getElementById('formModal').classList.add('hidden');
}

// ── Filter & Search ───────────────────────────────────────────
function setFilter(filter) {
  currentFilter = filter;
  document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
  const navEl = document.getElementById(`nav-${filter}`);
  if (navEl) navEl.classList.add('active');

  const titles = { all: 'All Assignments', Pending: 'Pending Assignments', Done: 'Completed Assignments', High: 'High Priority', Medium: 'Medium Priority', Low: 'Low Priority' };
  document.getElementById('pageTitle').textContent = titles[filter] || 'Assignments';
  renderCards();
}

function getFiltered() {
  const q = (document.getElementById('searchInput')?.value || document.getElementById('searchInputMobile')?.value || '').toLowerCase();
  return assignments.filter(a => {
    const matchSearch = !q || a.title.toLowerCase().includes(q) || a.subject.toLowerCase().includes(q);
    const matchFilter = currentFilter === 'all' || a.status === currentFilter || a.priority === currentFilter;
    return matchSearch && matchFilter;
  });
}

function syncSearch(el) {
  document.getElementById('searchInput').value = el.value;
  renderCards();
}

// ── Render ────────────────────────────────────────────────────
function renderCards() {
  const filtered = getFiltered();
  const grid = document.getElementById('cardsGrid');
  const empty = document.getElementById('emptyState');

  // Stats
  document.getElementById('statTotal').textContent = assignments.length;
  document.getElementById('statPending').textContent = assignments.filter(a => a.status === 'Pending').length;
  document.getElementById('statDone').textContent = assignments.filter(a => a.status === 'Done').length;
  document.getElementById('statHigh').textContent = assignments.filter(a => a.priority === 'High').length;

  // Badges
  document.getElementById('badge-all').textContent = assignments.length;
  document.getElementById('badge-Pending').textContent = assignments.filter(a => a.status === 'Pending').length;
  document.getElementById('badge-Done').textContent = assignments.filter(a => a.status === 'Done').length;

  if (filtered.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    empty.classList.add('flex');
    return;
  }

  empty.classList.add('hidden');
  empty.classList.remove('flex');

  grid.innerHTML = filtered.map(a => {
    const isDone = a.status === 'Done';
    const priorityColors = { High: 'bg-red-100 text-red-600', Medium: 'bg-amber-100 text-amber-600', Low: 'bg-emerald-100 text-emerald-600' };
    const dueDate = a.due ? new Date(a.due).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '—';
    const isOverdue = a.due && new Date(a.due) < new Date() && !isDone;

    return `
    <div class="bg-white rounded-2xl p-5 shadow-sm card-hover priority-${a.priority.toLowerCase()} ${isDone ? 'status-done' : ''}">
      <div class="flex items-start justify-between mb-3">
        <div class="flex-1 min-w-0 pr-2">
          <h3 class="task-title font-bold text-gray-800 text-base leading-snug truncate">${escHtml(a.title)}</h3>
          <p class="text-purple-500 text-xs font-medium mt-0.5"><i class="fas fa-book mr-1"></i>${escHtml(a.subject)}</p>
        </div>
        <span class="text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${priorityColors[a.priority]}">${a.priority}</span>
      </div>

      ${a.desc ? `<p class="text-gray-500 text-xs mb-3 line-clamp-2">${escHtml(a.desc)}</p>` : ''}

      <div class="flex items-center gap-2 mb-4">
        <i class="fas fa-calendar-alt text-gray-300 text-xs"></i>
        <span class="text-xs ${isOverdue ? 'text-red-500 font-semibold' : 'text-gray-400'}">
          ${isOverdue ? '⚠️ Overdue · ' : ''}${dueDate}
        </span>
      </div>

      <div class="flex items-center justify-between pt-3 border-t border-gray-50">
        <button onclick="toggleStatus('${a.id}')" class="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all ${isDone ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100' : 'bg-amber-50 text-amber-600 hover:bg-amber-100'}">
          <i class="fas ${isDone ? 'fa-undo' : 'fa-check'}"></i>
          ${isDone ? 'Mark Pending' : 'Mark Done'}
        </button>
        <div class="flex gap-1">
          <button onclick="openEditModal('${a.id}')" class="w-8 h-8 flex items-center justify-center rounded-lg bg-indigo-50 text-indigo-500 hover:bg-indigo-100 transition-all" title="Edit">
            <i class="fas fa-pen text-xs"></i>
          </button>
          <button onclick="openDeleteModal('${a.id}')" class="w-8 h-8 flex items-center justify-center rounded-lg bg-red-50 text-red-400 hover:bg-red-100 transition-all" title="Delete">
            <i class="fas fa-trash text-xs"></i>
          </button>
        </div>
      </div>

      ${a.file ? `
      <div class="mt-3 flex items-center gap-2 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2">
        <i class="fas ${getFileIcon(a.file.name.split('.').pop().toLowerCase())} text-sm shrink-0"></i>
        <span class="text-xs text-gray-600 font-medium truncate flex-1">${escHtml(a.file.name)}</span>
        <button onclick="previewFile('${a.id}')" class="w-6 h-6 flex items-center justify-center rounded-lg bg-blue-100 text-blue-500 hover:bg-blue-200 transition-all shrink-0" title="Preview / Open">
          <i class="fas fa-eye text-xs"></i>
        </button>
        <button onclick="downloadFile('${a.id}')" class="w-6 h-6 flex items-center justify-center rounded-lg bg-purple-100 text-purple-500 hover:bg-purple-200 transition-all shrink-0" title="Download">
          <i class="fas fa-download text-xs"></i>
        </button>
        <button onclick="removeFile('${a.id}')" class="w-6 h-6 flex items-center justify-center rounded-lg bg-red-100 text-red-400 hover:bg-red-200 transition-all shrink-0" title="Remove file">
          <i class="fas fa-times text-xs"></i>
        </button>
      </div>` : ''}
    </div>`;
  }).join('');
}

// ── Helpers ───────────────────────────────────────────────────
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showToast(msg, colorClass) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  toastMsg.className = `toast px-5 py-3 rounded-xl text-white text-sm font-medium shadow-xl flex items-center gap-2 ${colorClass}`;
  toastMsg.innerHTML = `<i class="fas fa-bell"></i> ${msg}`;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), 3000);
}

function logout() {
  localStorage.removeItem('st_session');
  window.location.replace('index.html');
}

// Close modals on overlay click
document.getElementById('deleteModal').addEventListener('click', function(e) {
  if (e.target === this) closeDeleteModal();
});
document.getElementById('formModal').addEventListener('click', function(e) {
  if (e.target === this) closeFormModal();
});

// ── AI Progress Tracker ───────────────────────────────────────
let aiPanelOpen = true;

function toggleAiPanel() {
  aiPanelOpen = !aiPanelOpen;
  document.getElementById('aiContent').classList.toggle('hidden', !aiPanelOpen);
  document.getElementById('aiChevron').className = aiPanelOpen ? 'fas fa-chevron-up' : 'fas fa-chevron-down';
}

function updateAiTracker() {
  const total = assignments.length;
  const done = assignments.filter(a => a.status === 'Done').length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  const today = new Date(); today.setHours(0,0,0,0);
  const weekEnd = new Date(today); weekEnd.setDate(today.getDate() + 7);

  const dueToday = assignments.filter(a => {
    if (a.status === 'Done' || !a.due) return false;
    const d = new Date(a.due); d.setHours(0,0,0,0);
    return d.getTime() === today.getTime();
  }).length;

  const dueWeek = assignments.filter(a => {
    if (a.status === 'Done' || !a.due) return false;
    const d = new Date(a.due); d.setHours(0,0,0,0);
    return d >= today && d <= weekEnd;
  }).length;

  const overdue = assignments.filter(a => {
    if (a.status === 'Done' || !a.due) return false;
    const d = new Date(a.due); d.setHours(0,0,0,0);
    return d < today;
  }).length;

  // Update overall bar
  document.getElementById('aiPercent').textContent = `${percent}%`;
  document.getElementById('aiProgressBar').style.width = `${percent}%`;
  document.getElementById('aiDueToday').textContent = dueToday;
  document.getElementById('aiDueWeek').textContent = dueWeek;
  document.getElementById('aiOverdue').textContent = overdue;

  // AI tip
  const tips = [
    percent === 0 ? '🚀 Start strong! Complete your first assignment today.' : null,
    percent === 100 ? '🎉 Amazing! You completed everything. Keep it up!' : null,
    overdue > 0 ? `⚠️ You have ${overdue} overdue assignment${overdue > 1 ? 's' : ''}. Tackle them first!` : null,
    dueToday > 0 ? `📅 ${dueToday} assignment${dueToday > 1 ? 's are' : ' is'} due today. Focus now!` : null,
    percent >= 75 ? '💪 Almost there! Just a few more to go.' : null,
    percent >= 50 ? '👍 Good progress! You are halfway through.' : null,
    percent > 0 && percent < 50 ? '📖 Keep going! Consistency is the key to success.' : null,
  ].filter(Boolean);
  document.getElementById('aiTip').textContent = tips[0] || '✨ Stay consistent and track your progress daily!';

  // Subject breakdown
  const subjects = {};
  assignments.forEach(a => {
    const s = a.subject || 'Unknown';
    if (!subjects[s]) subjects[s] = { total: 0, done: 0 };
    subjects[s].total++;
    if (a.status === 'Done') subjects[s].done++;
  });

  const subjectEl = document.getElementById('subjectBreakdown');
  const noSubEl = document.getElementById('noSubjects');
  const subjectKeys = Object.keys(subjects);

  if (subjectKeys.length === 0) {
    subjectEl.innerHTML = '';
    noSubEl.classList.remove('hidden');
    return;
  }
  noSubEl.classList.add('hidden');

  const subjectColors = ['from-purple-400 to-indigo-500', 'from-pink-400 to-rose-500', 'from-amber-400 to-orange-500', 'from-teal-400 to-emerald-500', 'from-blue-400 to-cyan-500', 'from-fuchsia-400 to-purple-500'];

  subjectEl.innerHTML = subjectKeys.map((s, i) => {
    const { total, done } = subjects[s];
    const pct = Math.round((done / total) * 100);
    const color = subjectColors[i % subjectColors.length];
    return `
    <div>
      <div class="flex items-center justify-between mb-1">
        <span class="text-xs font-semibold text-gray-700 truncate max-w-[60%]">${escHtml(s)}</span>
        <span class="text-xs text-gray-400">${done}/${total} <span class="font-bold text-gray-600">(${pct}%)</span></span>
      </div>
      <div class="w-full bg-gray-100 rounded-full h-2">
        <div class="subject-bar h-2 rounded-full bg-gradient-to-r ${color}" style="width:${pct}%"></div>
      </div>
    </div>`;
  }).join('');
}

// ── Notifications ─────────────────────────────────────────────
function getNotifications() {
  const today = new Date(); today.setHours(0,0,0,0);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const weekEnd = new Date(today); weekEnd.setDate(today.getDate() + 7);
  const notifs = [];

  assignments.forEach(a => {
    if (a.status === 'Done' || !a.due) return;
    const d = new Date(a.due); d.setHours(0,0,0,0);

    if (d < today) {
      notifs.push({ type: 'overdue', item: a, label: 'Overdue', color: 'bg-red-50 border-red-200', icon: 'fa-skull-crossbones text-red-500', badge: 'bg-red-100 text-red-600' });
    } else if (d.getTime() === today.getTime()) {
      notifs.push({ type: 'today', item: a, label: 'Due Today', color: 'bg-orange-50 border-orange-200', icon: 'fa-fire text-orange-500', badge: 'bg-orange-100 text-orange-600' });
    } else if (d.getTime() === tomorrow.getTime()) {
      notifs.push({ type: 'tomorrow', item: a, label: 'Due Tomorrow', color: 'bg-amber-50 border-amber-200', icon: 'fa-clock text-amber-500', badge: 'bg-amber-100 text-amber-600' });
    } else if (d <= weekEnd) {
      notifs.push({ type: 'week', item: a, label: 'Due This Week', color: 'bg-blue-50 border-blue-200', icon: 'fa-calendar-week text-blue-500', badge: 'bg-blue-100 text-blue-600' });
    }
  });

  // Sort: overdue first, then today, tomorrow, week
  const order = { overdue: 0, today: 1, tomorrow: 2, week: 3 };
  return notifs.sort((a, b) => order[a.type] - order[b.type]);
}

function updateNotifBadge() {
  const notifs = getNotifications();
  const badge = document.getElementById('notifBadge');
  const bell = document.getElementById('bellIcon');
  if (notifs.length > 0) {
    badge.textContent = notifs.length > 9 ? '9+' : notifs.length;
    badge.classList.remove('hidden');
    bell.classList.add('text-purple-500');
    bell.classList.remove('text-gray-500');
  } else {
    badge.classList.add('hidden');
    bell.classList.remove('text-purple-500');
    bell.classList.add('text-gray-500');
  }
}

function openNotifDrawer() {
  const notifs = getNotifications();
  const list = document.getElementById('notifList');
  const subtitle = document.getElementById('notifSubtitle');

  // Bell ring animation
  const bellBtn = document.getElementById('bellBtn');
  bellBtn.classList.add('bell-ring');
  setTimeout(() => bellBtn.classList.remove('bell-ring'), 500);

  subtitle.textContent = notifs.length === 0 ? 'All caught up! 🎉' : `${notifs.length} alert${notifs.length > 1 ? 's' : ''} need your attention`;

  if (notifs.length === 0) {
    list.innerHTML = `
    <div class="flex flex-col items-center justify-center h-full py-16 text-center">
      <div class="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
        <i class="fas fa-check-double text-green-500 text-2xl"></i>
      </div>
      <p class="text-gray-600 font-semibold">All clear!</p>
      <p class="text-gray-400 text-sm mt-1">No pending alerts right now.</p>
    </div>`;
  } else {
    list.innerHTML = notifs.map(n => {
      const dueDate = new Date(n.item.due).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
      const priorityColors = { High: 'text-red-500', Medium: 'text-amber-500', Low: 'text-emerald-500' };
      return `
      <div class="notif-item ${n.color} border rounded-xl p-3.5">
        <div class="flex items-start gap-3">
          <div class="w-8 h-8 bg-white rounded-lg flex items-center justify-center shrink-0 shadow-sm">
            <i class="fas ${n.icon} text-sm"></i>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 mb-0.5 flex-wrap">
              <span class="text-xs font-bold px-2 py-0.5 rounded-full ${n.badge}">${n.label}</span>
              <span class="text-xs font-semibold ${priorityColors[n.item.priority]}">${n.item.priority}</span>
            </div>
            <p class="text-sm font-bold text-gray-800 truncate">${escHtml(n.item.title)}</p>
            <p class="text-xs text-gray-500 mt-0.5"><i class="fas fa-book mr-1"></i>${escHtml(n.item.subject)}</p>
            <p class="text-xs text-gray-400 mt-1"><i class="fas fa-calendar-alt mr-1"></i>${dueDate}</p>
          </div>
        </div>
        <div class="flex gap-2 mt-2.5">
          <button onclick="toggleStatus('${n.item.id}'); updateNotifDrawerItem('${n.item.id}')" class="flex-1 text-xs py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 font-medium hover:bg-gray-50 transition-all">
            <i class="fas fa-check mr-1"></i>Mark Done
          </button>
          <button onclick="closeNotifDrawer(); openEditModal('${n.item.id}')" class="flex-1 text-xs py-1.5 bg-white border border-gray-200 rounded-lg text-gray-600 font-medium hover:bg-gray-50 transition-all">
            <i class="fas fa-pen mr-1"></i>Edit
          </button>
        </div>
      </div>`;
    }).join('');
  }

  document.getElementById('notifDrawer').classList.remove('closed');
  document.getElementById('notifDrawer').classList.add('open');
  document.getElementById('notifOverlay').classList.remove('hidden');
}

function closeNotifDrawer() {
  document.getElementById('notifDrawer').classList.remove('open');
  document.getElementById('notifDrawer').classList.add('closed');
  document.getElementById('notifOverlay').classList.add('hidden');
}

function updateNotifDrawerItem(id) {
  // Refresh drawer after marking done from inside it
  setTimeout(() => openNotifDrawer(), 300);
}
