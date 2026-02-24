// ============================================================
// StudyVault — script.js
// ระบบจัดเก็บชิ้นงานนักเรียน/นักศึกษา
// เก็บข้อมูลด้วย localStorage (โครงสร้างชัดเจน)
// ============================================================

// ===== CONSTANTS =====
const STORAGE_KEY = 'studyvault_data';
const DUE_SOON_DAYS = 3; // แจ้งเตือนงานที่ใกล้ถึงกำหนดภายใน 3 วัน

// ===== COLOR PALETTE สำหรับ subject =====
const SUBJECT_COLORS = [
  '#3d5a8a','#2e7d5e','#b45309','#7c3aed','#c0392b',
  '#0891b2','#9d174d','#065f46','#92400e','#1e3a5f'
];

// ===== STATE =====
let state = {
  subjects: [],          // Subject[]
  currentSubjectId: null, // ID วิชาที่เลือกอยู่
  currentView: 'dashboard', // 'dashboard' | 'subject' | 'search'
  editingSubjectId: null,   // ใช้ตอนแก้ไข
  editingAssignmentId: null,
  editingNoteId: null,
  pendingFiles: [],      // ไฟล์ที่รอแนบ (base64)
  existingFiles: [],     // ไฟล์เดิม (ตอนแก้ไข)
  confirmCallback: null, // callback สำหรับ confirm modal
};

// ============================================================
// DATA STRUCTURE
// Subject: { id, name, code, color, assignments[], notes[] }
// Assignment: { id, name, desc, dueDate, status, files[] }
//   File: { name, type, data (base64) }
// Note: { id, title, content, createdAt }
// ============================================================

// ===== MOCK DATA เริ่มต้น =====
const MOCK_DATA = {
  subjects: [
    {
      id: 'sub1',
      name: 'คณิตศาสตร์',
      code: 'MATH101',
      color: '#3d5a8a',
      assignments: [
        {
          id: 'asg1',
          name: 'แบบฝึกหัดบทที่ 3 — สมการเชิงเส้น',
          desc: 'ทำแบบฝึกหัดหน้า 45-48 ข้อ 1-20 พร้อมแสดงวิธีทำ',
          dueDate: getTodayPlusDays(2), // ใกล้ครบกำหนด
          status: 'pending',
          files: [],
        },
        {
          id: 'asg2',
          name: 'รายงานกลางภาค',
          desc: 'เขียนรายงานสรุปเนื้อหาบทที่ 1-5 ความยาวไม่น้อยกว่า 5 หน้า',
          dueDate: getTodayPlusDays(10),
          status: 'pending',
          files: [],
        },
        {
          id: 'asg3',
          name: 'แบบฝึกหัดบทที่ 1',
          desc: '',
          dueDate: getTodayPlusDays(-5),
          status: 'submitted',
          files: [],
        },
      ],
      notes: [
        {
          id: 'note1',
          title: 'สูตรสำคัญ',
          content: 'ax² + bx + c = 0\nx = (-b ± √(b²-4ac)) / 2a',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      id: 'sub2',
      name: 'ภาษาอังกฤษ',
      code: 'ENG201',
      color: '#2e7d5e',
      assignments: [
        {
          id: 'asg4',
          name: 'Essay Writing — My Future Career',
          desc: 'เขียน essay ภาษาอังกฤษความยาว 300-500 คำ เกี่ยวกับอาชีพในอนาคต',
          dueDate: getTodayPlusDays(1), // ใกล้ครบกำหนดมาก
          status: 'pending',
          files: [],
        },
        {
          id: 'asg5',
          name: 'Book Report — The Alchemist',
          desc: 'สรุปหนังสือและเขียน reflection 1 หน้า',
          dueDate: getTodayPlusDays(-3),
          status: 'submitted',
          files: [],
        },
      ],
      notes: [
        {
          id: 'note2',
          title: 'Vocabulary Week 3',
          content: 'Perseverance, Diligence, Ambiguous, Coherent, Eloquent',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      id: 'sub3',
      name: 'วิทยาศาสตร์',
      code: 'SCI301',
      color: '#b45309',
      assignments: [
        {
          id: 'asg6',
          name: 'ทดลองบทที่ 5 — การสังเคราะห์แสง',
          desc: 'ทำการทดลองและเขียนรายงานผลการทดลองส่งอาจารย์',
          dueDate: getTodayPlusDays(7),
          status: 'pending',
          files: [],
        },
      ],
      notes: [],
    },
  ],
};

// Helper: วันที่จากวันนี้ + n วัน (string YYYY-MM-DD)
function getTodayPlusDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}

// ============================================================
// STORAGE — อ่าน/เขียน localStorage
// ============================================================

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try { state.subjects = JSON.parse(raw); }
    catch { state.subjects = MOCK_DATA.subjects; saveData(); }
  } else {
    state.subjects = MOCK_DATA.subjects;
    saveData();
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.subjects));
}

// ============================================================
// UTILITY
// ============================================================

// สร้าง ID อัตโนมัติ
function genId() {
  return `id_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
}

// หาวิชาจาก ID
function findSubject(id) {
  return state.subjects.find(s => s.id === id);
}

// หา assignment จาก ID (ข้ามวิชา)
function findAssignment(asgId) {
  for (const sub of state.subjects) {
    const asg = sub.assignments.find(a => a.id === asgId);
    if (asg) return { subject: sub, assignment: asg };
  }
  return null;
}

// format วันที่เป็นภาษาไทย
function formatDate(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-');
  const months = ['','ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
  return `${parseInt(d)} ${months[parseInt(m)]} ${parseInt(y)+543}`;
}

// นับวันที่เหลือ (ลบ = เลยกำหนด)
function daysUntil(dateStr) {
  const today = new Date(); today.setHours(0,0,0,0);
  const due = new Date(dateStr); due.setHours(0,0,0,0);
  return Math.round((due - today) / 86400000);
}

// hex สีเป็น rgba อ่อน
function hexToRgba(hex, alpha=0.12) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ============================================================
// TOAST NOTIFICATION
// ============================================================

let toastTimer = null;
function showToast(msg, duration = 2500) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

// ============================================================
// MODAL HELPERS
// ============================================================

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
}
function closeModal(id) {
  document.getElementById(id).classList.add('hidden');
}

// ปิด modal เมื่อคลิก backdrop
document.querySelectorAll('.modal-backdrop').forEach(el => {
  el.addEventListener('click', e => {
    if (e.target === el) closeModal(el.id);
  });
});

// ปุ่ม close/cancel ใน modal
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.close));
});

// ============================================================
// RENDER SIDEBAR — รายชื่อวิชา
// ============================================================

function renderSidebar() {
  const list = document.getElementById('subjectList');
  list.innerHTML = '';

  state.subjects.forEach(sub => {
    const pendingCount = sub.assignments.filter(a => a.status === 'pending').length;
    const li = document.createElement('li');
    li.className = 'subject-item' + (state.currentSubjectId === sub.id ? ' active' : '');
    li.dataset.id = sub.id;
    li.innerHTML = `
      <span class="subject-dot" style="background:${sub.color}"></span>
      <span class="subject-item-name">${esc(sub.name)}</span>
      ${pendingCount > 0 ? `<span class="subject-badge">${pendingCount}</span>` : ''}
      <div class="subject-actions">
        <button class="btn-icon-xs" title="แก้ไข" data-action="edit-subject" data-id="${sub.id}">
          <i data-lucide="pencil"></i>
        </button>
        <button class="btn-icon-xs danger" title="ลบ" data-action="delete-subject" data-id="${sub.id}">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;
    // คลิกเลือกวิชา
    li.addEventListener('click', e => {
      if (e.target.closest('[data-action]')) return; // ป้องกัน event bubble
      selectSubject(sub.id);
    });
    list.appendChild(li);
  });

  lucide.createIcons(); // re-render Lucide icons
}

// ============================================================
// VIEW ROUTER — สลับ view
// ============================================================

function showView(viewName) {
  document.querySelectorAll('.view').forEach(el => el.classList.add('hidden'));
  document.getElementById('viewDashboard').classList.toggle('hidden', viewName !== 'dashboard');
  document.getElementById('viewSubject').classList.toggle('hidden', viewName !== 'subject');
  document.getElementById('viewSearch').classList.toggle('hidden', viewName !== 'search');
  state.currentView = viewName;

  // nav active state
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === viewName);
  });

  // sidebar active subject
  document.querySelectorAll('.subject-item').forEach(el => {
    el.classList.toggle('active', viewName === 'subject' && el.dataset.id === state.currentSubjectId);
  });
}

// ===== Dashboard =====
function showDashboard() {
  document.getElementById('pageTitle').textContent = 'Dashboard';
  document.getElementById('topbarActions').innerHTML = '';
  showView('dashboard');
  renderDashboard();
}

// ===== Subject View =====
function selectSubject(id) {
  state.currentSubjectId = id;
  const sub = findSubject(id);
  if (!sub) return;

  document.getElementById('pageTitle').textContent = sub.name;
  // Topbar actions: แก้ไข, ลบวิชา
  document.getElementById('topbarActions').innerHTML = `
    <button class="btn-ghost" id="tbEditSubject" title="แก้ไขวิชา">
      <i data-lucide="pencil" style="width:15px;height:15px"></i>
    </button>
    <button class="btn-ghost" id="tbDeleteSubject" title="ลบวิชา">
      <i data-lucide="trash-2" style="width:15px;height:15px"></i>
    </button>
  `;
  document.getElementById('tbEditSubject').addEventListener('click', () => openEditSubjectModal(id));
  document.getElementById('tbDeleteSubject').addEventListener('click', () => confirmDeleteSubject(id));

  showView('subject');
  renderSubjectView(sub);
  renderSidebar();
  lucide.createIcons();
}

// ===== Search View =====
function showSearch() {
  document.getElementById('pageTitle').textContent = 'ค้นหางาน';
  document.getElementById('topbarActions').innerHTML = '';
  showView('search');
  document.getElementById('searchResults').innerHTML = '';
}

// ============================================================
// DASHBOARD RENDER
// ============================================================

function renderDashboard() {
  // คำนวณสถิติ
  const allAssignments = state.subjects.flatMap(s => s.assignments.map(a => ({...a, subject: s})));
  const pending = allAssignments.filter(a => a.status === 'pending');
  const done = allAssignments.filter(a => a.status === 'submitted');
  const today = new Date(); today.setHours(0,0,0,0);

  const dueSoon = pending.filter(a => {
    const d = daysUntil(a.dueDate);
    return d >= 0 && d <= DUE_SOON_DAYS;
  });

  // Update stat cards
  document.getElementById('statSubjects').textContent = state.subjects.length;
  document.getElementById('statPending').textContent = pending.length;
  document.getElementById('statDueSoon').textContent = dueSoon.length;
  document.getElementById('statDone').textContent = done.length;

  // Alert block
  const alertBlock = document.getElementById('alertBlock');
  if (dueSoon.length > 0) {
    alertBlock.style.display = 'flex';
    alertBlock.innerHTML = `
      <i data-lucide="alert-triangle"></i>
      <div>
        <strong>งานใกล้ครบกำหนด!</strong>
        <ul>
          ${dueSoon.map(a => {
            const d = daysUntil(a.dueDate);
            const label = d === 0 ? 'วันนี้!' : d === 1 ? 'พรุ่งนี้' : `อีก ${d} วัน`;
            return `<li>${esc(a.name)} <em>(${esc(a.subject.name)} — ${label})</em></li>`;
          }).join('')}
        </ul>
      </div>
    `;
  } else {
    alertBlock.style.display = 'none';
  }

  // Table
  renderDashboardTable(allAssignments);
  lucide.createIcons();
}

function renderDashboardTable(assignments) {
  const sortVal = document.getElementById('dashboardSort').value;
  let sorted = [...assignments];

  if (sortVal === 'dueDate') {
    sorted.sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));
  } else if (sortVal === 'subject') {
    sorted.sort((a,b) => a.subject.name.localeCompare(b.subject.name, 'th'));
  } else if (sortVal === 'status') {
    sorted.sort((a,b) => a.status.localeCompare(b.status));
  }

  const tbody = document.getElementById('dashboardTableBody');
  if (sorted.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i data-lucide="inbox"></i><p>ยังไม่มีชิ้นงาน</p></div></td></tr>`;
    lucide.createIcons(); return;
  }

  tbody.innerHTML = sorted.map(a => {
    const days = daysUntil(a.dueDate);
    const dueBadge = a.status === 'pending' && days <= DUE_SOON_DAYS && days >= 0
      ? `<span class="due-badge">${days === 0 ? 'วันนี้!' : days === 1 ? 'พรุ่งนี้' : `อีก ${days} วัน`}</span>` : '';
    const overdueBadge = a.status === 'pending' && days < 0
      ? `<span class="due-badge">เลยกำหนด ${Math.abs(days)} วัน</span>` : '';

    return `
      <tr>
        <td><strong>${esc(a.name)}</strong></td>
        <td>
          <span class="subject-pill" style="--subject-color:${a.subject.color};--subject-bg:${hexToRgba(a.subject.color)}">
            ${esc(a.subject.name)}
          </span>
        </td>
        <td>${formatDate(a.dueDate)}${dueBadge}${overdueBadge}</td>
        <td>
          <span class="status-badge ${a.status}">
            ${a.status === 'submitted' ? '✓ ส่งแล้ว' : '⏳ ยังไม่ส่ง'}
          </span>
        </td>
        <td>
          <button class="btn-table-action" title="ดูวิชา" data-action="goto-subject" data-subid="${a.subject.id}">
            <i data-lucide="arrow-right"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');
  lucide.createIcons();
}

// ============================================================
// SUBJECT VIEW RENDER
// ============================================================

function renderSubjectView(sub) {
  // Reset tabs
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'assignments'));
  document.getElementById('tabAssignments').classList.remove('hidden');
  document.getElementById('tabNotes').classList.add('hidden');

  renderAssignmentCards(sub);
  renderNoteCards(sub);
}

// ===== Assignment Cards =====
function renderAssignmentCards(sub, filterText = '') {
  const container = document.getElementById('assignmentCards');
  let assignments = sub.assignments;

  // กรองตามคำค้นหา
  if (filterText) {
    const q = filterText.toLowerCase();
    assignments = assignments.filter(a =>
      a.name.toLowerCase().includes(q) || (a.desc && a.desc.toLowerCase().includes(q))
    );
  }

  // เรียงตามวันที่
  assignments = [...assignments].sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));

  if (assignments.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <i data-lucide="clipboard-list"></i>
        <p>${filterText ? 'ไม่พบชิ้นงานที่ค้นหา' : 'ยังไม่มีชิ้นงาน กดปุ่ม "เพิ่มงาน" เพื่อเริ่มต้น'}</p>
      </div>`;
    lucide.createIcons(); return;
  }

  container.innerHTML = assignments.map(a => {
    const days = daysUntil(a.dueDate);
    let dueClass = '';
    let dueLabel = formatDate(a.dueDate);
    if (a.status === 'pending') {
      if (days < 0) { dueClass = 'overdue'; dueLabel += ` (เลยกำหนด ${Math.abs(days)} วัน)`; }
      else if (days <= DUE_SOON_DAYS) { dueClass = 'soon'; dueLabel += days === 0 ? ' (วันนี้!)' : ` (อีก ${days} วัน)`; }
    }

    const filesHtml = a.files && a.files.length > 0
      ? `<div class="card-files">${a.files.map(f => `
          <span class="file-chip" title="${esc(f.name)}" data-action="open-file" data-asgid="${a.id}">
            <i data-lucide="paperclip"></i>${esc(shortName(f.name))}
          </span>`).join('')}</div>`
      : '';

    return `
      <div class="assignment-card" style="--subject-color:${sub.color}">
        <div class="card-top">
          <div class="card-name">${esc(a.name)}</div>
          <div class="card-actions">
            <button class="btn-icon-xs" title="สลับสถานะ" data-action="toggle-status" data-id="${a.id}" data-subid="${sub.id}">
              <i data-lucide="${a.status === 'submitted' ? 'rotate-ccw' : 'check'}"></i>
            </button>
            <button class="btn-icon-xs" title="แก้ไข" data-action="edit-assignment" data-id="${a.id}" data-subid="${sub.id}">
              <i data-lucide="pencil"></i>
            </button>
            <button class="btn-icon-xs danger" title="ลบ" data-action="delete-assignment" data-id="${a.id}" data-subid="${sub.id}">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </div>
        ${a.desc ? `<p class="card-desc">${esc(a.desc)}</p>` : ''}
        <div class="card-meta">
          <div class="card-due ${dueClass}">
            <i data-lucide="calendar"></i>${dueLabel}
          </div>
          <span class="status-badge ${a.status}">
            ${a.status === 'submitted' ? '✓ ส่งแล้ว' : '⏳ ยังไม่ส่ง'}
          </span>
        </div>
        ${filesHtml}
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

// ===== Note Cards =====
function renderNoteCards(sub) {
  const container = document.getElementById('notesGrid');
  if (sub.notes.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <i data-lucide="notebook"></i>
        <p>ยังไม่มีบันทึก กดปุ่ม "เพิ่มบันทึก" เพื่อเริ่มต้น</p>
      </div>`;
    lucide.createIcons(); return;
  }

  container.innerHTML = sub.notes.map(n => `
    <div class="note-card">
      <div class="note-card-header">
        <div class="note-card-title">${esc(n.title)}</div>
        <div class="card-actions">
          <button class="btn-icon-xs" title="แก้ไข" data-action="edit-note" data-id="${n.id}" data-subid="${sub.id}">
            <i data-lucide="pencil"></i>
          </button>
          <button class="btn-icon-xs danger" title="ลบ" data-action="delete-note" data-id="${n.id}" data-subid="${sub.id}">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
      <div class="note-card-content">${esc(n.content)}</div>
      <span class="note-card-date">${formatDate(n.createdAt.split('T')[0])}</span>
    </div>
  `).join('');
  lucide.createIcons();
}

// ===== helper: ชื่อไฟล์สั้น =====
function shortName(name, max = 18) {
  return name.length > max ? name.slice(0, max - 3) + '...' : name;
}

// ===== helper: escape HTML =====
function esc(str) {
  return String(str || '')
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

// ============================================================
// SUBJECT MODAL
// ============================================================

const SUBJECT_COLORS_DISPLAY = SUBJECT_COLORS;
let selectedColor = SUBJECT_COLORS_DISPLAY[0];

function buildColorPicker(selected) {
  selectedColor = selected || SUBJECT_COLORS_DISPLAY[0];
  const picker = document.getElementById('colorPicker');
  picker.innerHTML = SUBJECT_COLORS_DISPLAY.map(c => `
    <span class="color-swatch ${c === selectedColor ? 'selected' : ''}"
      style="background:${c}" data-color="${c}"></span>
  `).join('');

  // Event listener บน swatches
  picker.querySelectorAll('.color-swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      picker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
      sw.classList.add('selected');
      selectedColor = sw.dataset.color;
    });
  });
}

// เปิด modal เพิ่มวิชา
function openAddSubjectModal() {
  state.editingSubjectId = null;
  document.getElementById('modalSubjectTitle').textContent = 'เพิ่มวิชาใหม่';
  document.getElementById('inputSubjectName').value = '';
  document.getElementById('inputSubjectCode').value = '';
  buildColorPicker(SUBJECT_COLORS_DISPLAY[0]);
  openModal('modalSubject');
}

// เปิด modal แก้ไขวิชา
function openEditSubjectModal(id) {
  const sub = findSubject(id);
  if (!sub) return;
  state.editingSubjectId = id;
  document.getElementById('modalSubjectTitle').textContent = 'แก้ไขวิชา';
  document.getElementById('inputSubjectName').value = sub.name;
  document.getElementById('inputSubjectCode').value = sub.code || '';
  buildColorPicker(sub.color);
  openModal('modalSubject');
}

// บันทึกวิชา (เพิ่ม/แก้ไข)
document.getElementById('btnSaveSubject').addEventListener('click', () => {
  const name = document.getElementById('inputSubjectName').value.trim();
  const code = document.getElementById('inputSubjectCode').value.trim();
  if (!name) { showToast('กรุณาใส่ชื่อวิชา'); return; }

  if (state.editingSubjectId) {
    // แก้ไข
    const sub = findSubject(state.editingSubjectId);
    if (sub) { sub.name = name; sub.code = code; sub.color = selectedColor; }
    showToast('แก้ไขวิชาแล้ว ✓');
  } else {
    // เพิ่มใหม่
    state.subjects.push({
      id: genId(), name, code, color: selectedColor,
      assignments: [], notes: [],
    });
    showToast('เพิ่มวิชาแล้ว ✓');
  }

  saveData();
  closeModal('modalSubject');
  renderSidebar();
  if (state.currentView === 'dashboard') renderDashboard();
  else if (state.editingSubjectId === state.currentSubjectId) {
    document.getElementById('pageTitle').textContent = name;
  }
});

// ============================================================
// ASSIGNMENT MODAL
// ============================================================

// เปิด modal เพิ่มงาน
function openAddAssignmentModal(subjectId) {
  state.editingAssignmentId = null;
  state.pendingFiles = [];
  state.existingFiles = [];
  document.getElementById('modalAssignmentTitle').textContent = 'เพิ่มชิ้นงานใหม่';
  document.getElementById('inputAssignmentName').value = '';
  document.getElementById('inputAssignmentDesc').value = '';
  document.getElementById('inputAssignmentDate').value = '';
  document.getElementById('inputAssignmentStatus').value = 'pending';
  document.getElementById('fileList').innerHTML = '';
  openModal('modalAssignment');
}

// เปิด modal แก้ไขงาน
function openEditAssignmentModal(subId, asgId) {
  const sub = findSubject(subId);
  if (!sub) return;
  const asg = sub.assignments.find(a => a.id === asgId);
  if (!asg) return;

  state.editingAssignmentId = asgId;
  state.pendingFiles = [];
  state.existingFiles = [...(asg.files || [])];

  document.getElementById('modalAssignmentTitle').textContent = 'แก้ไขชิ้นงาน';
  document.getElementById('inputAssignmentName').value = asg.name;
  document.getElementById('inputAssignmentDesc').value = asg.desc || '';
  document.getElementById('inputAssignmentDate').value = asg.dueDate;
  document.getElementById('inputAssignmentStatus').value = asg.status;
  renderFileList();
  openModal('modalAssignment');
}

// บันทึกงาน
document.getElementById('btnSaveAssignment').addEventListener('click', () => {
  const name = document.getElementById('inputAssignmentName').value.trim();
  const desc = document.getElementById('inputAssignmentDesc').value.trim();
  const dueDate = document.getElementById('inputAssignmentDate').value;
  const status = document.getElementById('inputAssignmentStatus').value;

  if (!name) { showToast('กรุณาใส่ชื่องาน'); return; }
  if (!dueDate) { showToast('กรุณาเลือกวันที่ส่ง'); return; }

  const sub = findSubject(state.currentSubjectId);
  if (!sub) return;

  const files = [...state.existingFiles, ...state.pendingFiles];

  if (state.editingAssignmentId) {
    const asg = sub.assignments.find(a => a.id === state.editingAssignmentId);
    if (asg) { asg.name = name; asg.desc = desc; asg.dueDate = dueDate; asg.status = status; asg.files = files; }
    showToast('แก้ไขชิ้นงานแล้ว ✓');
  } else {
    sub.assignments.push({ id: genId(), name, desc, dueDate, status, files });
    showToast('เพิ่มชิ้นงานแล้ว ✓');
  }

  saveData();
  closeModal('modalAssignment');
  renderAssignmentCards(sub);
  renderSidebar();
  if (state.currentView === 'dashboard') renderDashboard();
  else renderDashboard(); // update stats silently
});

// ============================================================
// FILE HANDLING (base64 เก็บใน localStorage)
// ============================================================

function renderFileList() {
  const container = document.getElementById('fileList');
  const allFiles = [...state.existingFiles, ...state.pendingFiles];
  container.innerHTML = allFiles.map((f, idx) => `
    <div class="file-item">
      <i data-lucide="file"></i>
      <span class="file-item-name" title="${esc(f.name)}">${esc(f.name)}</span>
      <button class="file-item-remove" data-idx="${idx}" title="ลบไฟล์">
        <i data-lucide="x"></i>
      </button>
    </div>
  `).join('');

  // ลบไฟล์
  container.querySelectorAll('.file-item-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.dataset.idx);
      if (idx < state.existingFiles.length) {
        state.existingFiles.splice(idx, 1);
      } else {
        state.pendingFiles.splice(idx - state.existingFiles.length, 1);
      }
      renderFileList();
    });
  });
  lucide.createIcons();
}

// อ่านไฟล์เป็น base64
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve({ name: file.name, type: file.type, data: e.target.result });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// File input change
document.getElementById('inputFile').addEventListener('change', async e => {
  const files = Array.from(e.target.files);
  for (const f of files) {
    if (f.size > 5 * 1024 * 1024) { showToast(`${f.name} ใหญ่เกิน 5MB`); continue; }
    const fileObj = await readFileAsBase64(f);
    state.pendingFiles.push(fileObj);
  }
  renderFileList();
  e.target.value = '';
});

// Drag & drop
const fileDrop = document.getElementById('fileDrop');
fileDrop.addEventListener('dragover', e => { e.preventDefault(); fileDrop.classList.add('drag-over'); });
fileDrop.addEventListener('dragleave', () => fileDrop.classList.remove('drag-over'));
fileDrop.addEventListener('drop', async e => {
  e.preventDefault();
  fileDrop.classList.remove('drag-over');
  const files = Array.from(e.dataTransfer.files);
  for (const f of files) {
    if (f.size > 5 * 1024 * 1024) { showToast(`${f.name} ใหญ่เกิน 5MB`); continue; }
    const fileObj = await readFileAsBase64(f);
    state.pendingFiles.push(fileObj);
  }
  renderFileList();
});
fileDrop.addEventListener('click', e => {
  if (!e.target.classList.contains('file-link')) return;
  document.getElementById('inputFile').click();
});

// ============================================================
// NOTE MODAL
// ============================================================

function openAddNoteModal() {
  state.editingNoteId = null;
  document.getElementById('modalNoteTitle').textContent = 'เพิ่มบันทึก';
  document.getElementById('inputNoteTitle').value = '';
  document.getElementById('inputNoteContent').value = '';
  openModal('modalNote');
}

function openEditNoteModal(subId, noteId) {
  const sub = findSubject(subId);
  if (!sub) return;
  const note = sub.notes.find(n => n.id === noteId);
  if (!note) return;
  state.editingNoteId = noteId;
  document.getElementById('modalNoteTitle').textContent = 'แก้ไขบันทึก';
  document.getElementById('inputNoteTitle').value = note.title;
  document.getElementById('inputNoteContent').value = note.content;
  openModal('modalNote');
}

document.getElementById('btnSaveNote').addEventListener('click', () => {
  const title = document.getElementById('inputNoteTitle').value.trim();
  const content = document.getElementById('inputNoteContent').value.trim();
  if (!title) { showToast('กรุณาใส่หัวข้อบันทึก'); return; }

  const sub = findSubject(state.currentSubjectId);
  if (!sub) return;

  if (state.editingNoteId) {
    const note = sub.notes.find(n => n.id === state.editingNoteId);
    if (note) { note.title = title; note.content = content; }
    showToast('แก้ไขบันทึกแล้ว ✓');
  } else {
    sub.notes.push({ id: genId(), title, content, createdAt: new Date().toISOString() });
    showToast('เพิ่มบันทึกแล้ว ✓');
  }

  saveData();
  closeModal('modalNote');
  renderNoteCards(sub);
});

// ============================================================
// DELETE CONFIRMATIONS
// ============================================================

function confirmDeleteSubject(id) {
  const sub = findSubject(id);
  if (!sub) return;
  document.getElementById('confirmMsg').textContent =
    `คุณแน่ใจหรือไม่ที่จะลบวิชา "${sub.name}"? ชิ้นงานและบันทึกทั้งหมดจะถูกลบด้วย`;
  state.confirmCallback = () => {
    state.subjects = state.subjects.filter(s => s.id !== id);
    if (state.currentSubjectId === id) { state.currentSubjectId = null; showDashboard(); }
    saveData(); renderSidebar();
    if (state.currentView === 'dashboard') renderDashboard();
    showToast('ลบวิชาแล้ว');
  };
  openModal('modalConfirm');
}

function confirmDeleteAssignment(subId, asgId) {
  state.confirmCallback = () => {
    const sub = findSubject(subId);
    if (!sub) return;
    sub.assignments = sub.assignments.filter(a => a.id !== asgId);
    saveData();
    renderAssignmentCards(sub);
    renderSidebar();
    showToast('ลบชิ้นงานแล้ว');
  };
  openModal('modalConfirm');
  document.getElementById('confirmMsg').textContent = 'คุณแน่ใจหรือไม่ที่จะลบชิ้นงานนี้?';
}

function confirmDeleteNote(subId, noteId) {
  state.confirmCallback = () => {
    const sub = findSubject(subId);
    if (!sub) return;
    sub.notes = sub.notes.filter(n => n.id !== noteId);
    saveData();
    renderNoteCards(sub);
    showToast('ลบบันทึกแล้ว');
  };
  openModal('modalConfirm');
  document.getElementById('confirmMsg').textContent = 'คุณแน่ใจหรือไม่ที่จะลบบันทึกนี้?';
}

// ปุ่มยืนยันลบ
document.getElementById('btnConfirmDelete').addEventListener('click', () => {
  if (state.confirmCallback) state.confirmCallback();
  state.confirmCallback = null;
  closeModal('modalConfirm');
});

// ============================================================
// GLOBAL EVENT DELEGATION — จัดการ action ทั้งหมด
// ============================================================

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;
  const subId = el.dataset.subid;

  switch (action) {
    // สลับสถานะงาน (ส่ง/ยังไม่ส่ง)
    case 'toggle-status': {
      const sub = findSubject(subId);
      if (!sub) break;
      const asg = sub.assignments.find(a => a.id === id);
      if (!asg) break;
      asg.status = asg.status === 'submitted' ? 'pending' : 'submitted';
      saveData();
      renderAssignmentCards(sub);
      renderSidebar();
      showToast(asg.status === 'submitted' ? 'เปลี่ยนสถานะ: ส่งแล้ว ✓' : 'เปลี่ยนสถานะ: ยังไม่ส่ง');
      break;
    }
    // แก้ไข assignment
    case 'edit-assignment':
      openEditAssignmentModal(subId, id);
      break;
    // ลบ assignment
    case 'delete-assignment':
      confirmDeleteAssignment(subId, id);
      break;
    // แก้ไข subject (จาก sidebar)
    case 'edit-subject':
      openEditSubjectModal(id);
      break;
    // ลบ subject (จาก sidebar)
    case 'delete-subject':
      confirmDeleteSubject(id);
      break;
    // แก้ไข note
    case 'edit-note':
      openEditNoteModal(subId, id);
      break;
    // ลบ note
    case 'delete-note':
      confirmDeleteNote(subId, id);
      break;
    // ไปที่ subject จาก dashboard table
    case 'goto-subject':
      selectSubject(el.dataset.subid);
      break;
    // เปิดไฟล์ (base64 download)
    case 'open-file': {
      // หา assignment จาก currentSubject
      const sub = findSubject(state.currentSubjectId);
      if (!sub) break;
      const asg = sub.assignments.find(a => a.id === el.dataset.asgid);
      if (!asg || !asg.files) break;
      // เปิดไฟล์ทุกไฟล์ใน assignment
      asg.files.forEach(f => {
        const a = document.createElement('a');
        a.href = f.data;
        a.download = f.name;
        a.click();
      });
      break;
    }
  }
});

// ============================================================
// TOPBAR BUTTONS
// ============================================================

// Add Subject (sidebar btn)
document.getElementById('btnAddSubject').addEventListener('click', openAddSubjectModal);

// Add Assignment (subject view)
document.getElementById('btnAddAssignment').addEventListener('click', () => {
  if (!state.currentSubjectId) return;
  openAddAssignmentModal(state.currentSubjectId);
});

// Add Note (subject view)
document.getElementById('btnAddNote').addEventListener('click', () => {
  if (!state.currentSubjectId) return;
  openAddNoteModal();
});

// ============================================================
// NAV ITEMS
// ============================================================

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    const view = item.dataset.view;
    if (view === 'dashboard') showDashboard();
    else if (view === 'search') showSearch();
    closeSidebar();
  });
});

// ============================================================
// TABS (assignments / notes)
// ============================================================

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const pane = tab.dataset.tab;
    document.getElementById('tabAssignments').classList.toggle('hidden', pane !== 'assignments');
    document.getElementById('tabNotes').classList.toggle('hidden', pane !== 'notes');
  });
});

// ============================================================
// SEARCH (inline in subject view)
// ============================================================

document.getElementById('subjectSearch').addEventListener('input', e => {
  const sub = findSubject(state.currentSubjectId);
  if (sub) renderAssignmentCards(sub, e.target.value);
});

// ============================================================
// GLOBAL SEARCH
// ============================================================

document.getElementById('globalSearch').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase();
  const container = document.getElementById('searchResults');

  if (!q) { container.innerHTML = ''; return; }

  const results = [];
  state.subjects.forEach(sub => {
    sub.assignments.forEach(a => {
      if (a.name.toLowerCase().includes(q) || (a.desc && a.desc.toLowerCase().includes(q))) {
        results.push({ ...a, subjectName: sub.name, subjectColor: sub.color, subjectId: sub.id });
      }
    });
  });

  if (results.length === 0) {
    container.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <i data-lucide="search-x"></i><p>ไม่พบชิ้นงานที่ค้นหา</p></div>`;
    lucide.createIcons(); return;
  }

  container.innerHTML = results.map(a => {
    const days = daysUntil(a.dueDate);
    let dueClass = '';
    if (a.status === 'pending') {
      if (days < 0) dueClass = 'overdue';
      else if (days <= DUE_SOON_DAYS) dueClass = 'soon';
    }
    return `
      <div class="assignment-card" style="--subject-color:${a.subjectColor}; cursor:pointer"
        data-action="goto-subject" data-subid="${a.subjectId}">
        <div class="card-top">
          <div class="card-name">${esc(a.name)}</div>
          <span class="subject-pill" style="--subject-color:${a.subjectColor};--subject-bg:${hexToRgba(a.subjectColor)}">
            ${esc(a.subjectName)}
          </span>
        </div>
        ${a.desc ? `<p class="card-desc">${esc(a.desc)}</p>` : ''}
        <div class="card-meta">
          <div class="card-due ${dueClass}"><i data-lucide="calendar"></i>${formatDate(a.dueDate)}</div>
          <span class="status-badge ${a.status}">${a.status === 'submitted' ? '✓ ส่งแล้ว' : '⏳ ยังไม่ส่ง'}</span>
        </div>
      </div>`;
  }).join('');
  lucide.createIcons();
});

// ============================================================
// DASHBOARD SORT
// ============================================================

document.getElementById('dashboardSort').addEventListener('change', () => {
  const allAssignments = state.subjects.flatMap(s => s.assignments.map(a => ({...a, subject: s})));
  renderDashboardTable(allAssignments);
});

// ============================================================
// SIDEBAR MOBILE
// ============================================================

function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('overlay').classList.add('active');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('active');
}

document.getElementById('hamburger').addEventListener('click', openSidebar);
document.getElementById('sidebarClose').addEventListener('click', closeSidebar);
document.getElementById('overlay').addEventListener('click', closeSidebar);

// ============================================================
// INIT
// ============================================================

function init() {
  loadData();
  renderSidebar();
  showDashboard();
  lucide.createIcons();
}

// รอ DOM และ Lucide พร้อมก่อน init
document.addEventListener('DOMContentLoaded', init);