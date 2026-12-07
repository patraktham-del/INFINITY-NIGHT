/* INFINITY NIGHT — admin dashboard */

import { isSupabaseConfigured, supabase } from './supabaseClient.js';
import {
  authErrorMessage,
  getCurrentSession,
  isAdminUser,
  signInAccount,
  signOutAccount
} from './auth.js';
import { STATUS_LABELS, STATUS_OPTIONS } from './applications.js';
import { initParticles, initSmokeTransition } from './effects.js';

const authCard = document.getElementById('adminAuth');
const loginForm = document.getElementById('adminLoginForm');
const loginEmail = document.getElementById('gEmail');
const loginPassword = document.getElementById('gPassword');
const loginError = document.getElementById('gLoginError');
const deniedCard = document.getElementById('adminDenied');
const deniedEmail = document.getElementById('deniedEmail');
const deniedLogout = document.getElementById('deniedLogout');
const dashboard = document.getElementById('adminDashboard');
const adminWho = document.getElementById('adminWho');
const adminLogout = document.getElementById('adminLogout');
const statusFilter = document.getElementById('statusFilter');
const refreshBtn = document.getElementById('refreshBtn');
const feedback = document.getElementById('adminFeedback');
const list = document.getElementById('adminList');
const emptyState = document.getElementById('adminEmpty');

const roleLabels = { player: 'ผู้เล่น', admin: 'แอดมิน' };

let applications = [];
let currentUserId = null;
let loading = false;

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const formatDateTime = (iso) => {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
  } catch {
    return iso;
  }
};

const toLocalInput = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return (
    date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
    'T' + pad(date.getHours()) + ':' + pad(date.getMinutes())
  );
};

const showAuth = (message) => {
  dashboard.hidden = true;
  deniedCard.hidden = true;
  authCard.hidden = false;
  if (message && loginError) loginError.textContent = message;
};

const showDenied = (user) => {
  dashboard.hidden = true;
  authCard.hidden = true;
  deniedCard.hidden = false;
  if (deniedEmail) deniedEmail.textContent = user?.email || '';
};

const renderFilters = () => {
  statusFilter.innerHTML = '';
  const all = el('option', null, 'ทั้งหมด');
  all.value = 'all';
  statusFilter.append(all);
  STATUS_OPTIONS.forEach((key) => {
    const option = el('option', null, STATUS_LABELS[key]);
    option.value = key;
    statusFilter.append(option);
  });
  statusFilter.value = 'all';
};

const loadApplications = async () => {
  if (!supabase || loading) return;
  loading = true;
  feedback.textContent = '';
  try {
    const { data, error } = await supabase
      .from('applications')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    applications = data ?? [];
    render();
  } catch (error) {
    feedback.textContent =
      String(error?.message || '').includes('does not exist')
        ? 'ยังไม่พบตาราง/คอลัมน์ — กรุณารัน supabase/schema.sql ก่อน'
        : 'โหลดใบสมัครไม่สำเร็จ กรุณาลองใหม่';
  } finally {
    loading = false;
  }
};

const addMeta = (dl, label, value) => {
  const dt = el('dt', null, label);
  const dd = el('dd', null, value === null || value === undefined || value === '' ? '-' : String(value));
  dl.append(dt, dd);
  return dd;
};

const buildCard = (application) => {
  const card = el('article', 'admin-card');

  const head = el('div', 'admin-card-head');
  const nameBlock = el('p', 'admin-card-name', application.name || application.player_name || '(ไม่มีชื่อ)');
  nameBlock.append(el('span', null, (roleLabels[application.role] || application.role) + ' · ' + formatDateTime(application.created_at)));

  const status = application.status || 'pending';
  const badge = el('span', 'status-badge status-' + status, STATUS_LABELS[status] || status);
  head.append(nameBlock, badge);

  const meta = el('dl', 'admin-meta');
  addMeta(meta, 'อีเมล', application.email);
  addMeta(meta, 'อายุ', application.age);
  addMeta(meta, 'ดิสคอร์ด', application.discord);
  addMeta(meta, 'ชื่อตัวละคร', application.character_name);
  const interviewDd = addMeta(
    meta,
    'นัดสัมภาษณ์',
    application.interview_at ? formatDateTime(application.interview_at) : ''
  );

  card.append(head, meta);

  if (application.reason) {
    const reason = el('div', 'admin-reason');
    reason.append(el('strong', null, 'เหตุผล'), document.createTextNode(application.reason));
    card.append(reason);
  }

  if (application.experience) {
    const experience = el('div', 'admin-reason');
    experience.append(el('strong', null, 'ประสบการณ์'), document.createTextNode(application.experience));
    card.append(experience);
  }

  const controls = el('div', 'admin-controls');

  const statusField = el('div', 'field');
  const statusLabel = el('label', null, 'สถานะ');
  statusLabel.htmlFor = 'status-' + application.id;
  const statusSelect = document.createElement('select');
  statusSelect.id = 'status-' + application.id;
  const optionKeys = STATUS_OPTIONS.slice();
  if (application.status && !optionKeys.includes(application.status)) optionKeys.push(application.status);
  optionKeys.forEach((key) => {
    const option = el('option', null, STATUS_LABELS[key] || key);
    option.value = key;
    statusSelect.append(option);
  });
  statusSelect.value = status;
  statusField.append(statusLabel, statusSelect);

  const interviewField = el('div', 'field');
  const interviewLabel = el('label', null, 'นัดสัมภาษณ์');
  interviewLabel.htmlFor = 'interview-' + application.id;
  const interviewInput = document.createElement('input');
  interviewInput.type = 'datetime-local';
  interviewInput.id = 'interview-' + application.id;
  interviewInput.value = toLocalInput(application.interview_at);
  interviewField.append(interviewLabel, interviewInput);

  const noteField = el('div', 'field');
  const noteLabel = el('label', null, 'บันทึกแอดมิน');
  noteLabel.htmlFor = 'note-' + application.id;
  const noteInput = document.createElement('textarea');
  noteInput.id = 'note-' + application.id;
  noteInput.rows = 2;
  noteInput.maxLength = 1000;
  noteInput.placeholder = 'บันทึกภายใน (ผู้สมัครไม่เห็น)';
  noteInput.value = application.admin_note || '';
  noteField.append(noteLabel, noteInput);

  controls.append(statusField, interviewField, noteField);

  const saveWrap = el('div', 'admin-save');
  const saveButton = el('button', 'btn btn-solid', 'บันทึก');
  saveButton.type = 'button';
  saveButton.append(el('span', null, 'Save Changes'));
  saveWrap.append(saveButton);

  saveButton.addEventListener('click', async () => {
    saveButton.disabled = true;
    saveButton.classList.add('is-busy');
    feedback.textContent = '';

    const nextStatus = statusSelect.value;
    const interviewAt = interviewInput.value ? new Date(interviewInput.value).toISOString() : null;
    const note = noteInput.value.trim() || null;

    try {
      const { error } = await supabase
        .from('applications')
        .update({
          status: nextStatus,
          interview_at: interviewAt,
          admin_note: note,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', application.id);
      if (error) throw error;

      application.status = nextStatus;
      application.interview_at = interviewAt;
      application.admin_note = note;
      badge.className = 'status-badge status-' + nextStatus;
      badge.textContent = STATUS_LABELS[nextStatus] || nextStatus;
      interviewDd.textContent = interviewAt ? formatDateTime(interviewAt) : '-';
      feedback.textContent = 'บันทึกใบสมัครของ ' + (application.name || application.player_name || '') + ' แล้ว';
      applyFilter();
    } catch {
      feedback.textContent = 'บันทึกไม่สำเร็จ กรุณาลองใหม่';
    } finally {
      saveButton.disabled = false;
      saveButton.classList.remove('is-busy');
    }
  });

  card.append(controls, saveWrap);
  return card;
};

const applyFilter = () => {
  const value = statusFilter.value;
  const visible = applications.filter((application) => value === 'all' || application.status === value);
  list.innerHTML = '';
  visible.forEach((application) => list.append(buildCard(application)));
  emptyState.hidden = visible.length > 0;
};

const render = () => applyFilter();

const showDashboard = () => {
  authCard.hidden = true;
  deniedCard.hidden = true;
  dashboard.hidden = false;
};

const route = (user) => {
  if (!user) {
    currentUserId = null;
    showAuth();
    return;
  }

  if (!isAdminUser(user)) {
    currentUserId = null;
    showDenied(user);
    return;
  }

  adminWho.textContent = user.email || '';
  if (currentUserId !== user.id) {
    currentUserId = user.id;
    showDashboard();
    loadApplications();
  } else {
    showDashboard();
  }
};

renderFilters();

initSmokeTransition();
initParticles();

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginError.textContent = '';
    const email = loginEmail.value.trim();
    const password = loginPassword.value;
    if (!email || !password) {
      loginError.textContent = 'กรุณากรอกอีเมลและรหัสผ่าน';
      return;
    }
    const submitButton = loginForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.classList.add('is-busy');
    try {
      await signInAccount(email, password);
      loginPassword.value = '';
    } catch (error) {
      loginError.textContent = error.message;
    } finally {
      submitButton.disabled = false;
      submitButton.classList.remove('is-busy');
    }
  });
}

const doSignOut = () => signOutAccount();

if (adminLogout) adminLogout.addEventListener('click', doSignOut);
if (deniedLogout) deniedLogout.addEventListener('click', doSignOut);
if (refreshBtn) refreshBtn.addEventListener('click', loadApplications);
if (statusFilter) statusFilter.addEventListener('change', applyFilter);

if (!isSupabaseConfigured || !supabase) {
  showAuth('ยังไม่ได้ตั้งค่า Supabase — กรุณากรอกค่าใน .env.local ก่อน');
} else {
  getCurrentSession()
    .then((session) => route(session?.user ?? null))
    .catch(() => route(null));

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'TOKEN_REFRESHED') return;
    route(session?.user ?? null);
  });
}
