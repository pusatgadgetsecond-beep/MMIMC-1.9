// ============================================================
//  app.js — IMC Monitoring Dashboard Logic
// ============================================================

'use strict';

// ── Config ──────────────────────────────────────────────────
const CFG = {
  api: 'https://sheetdb.io/api/v1/zzippakfrl9rk',
  sheet: 'Konten Kreator',
  targetBulanan: 900000,
  targetHarian: 30000,
  targetStory: 25,
  refreshInterval: 30000,
  credentials: { user: 'haikalganteng', pass: 'haikal123' },
};

// ── State ────────────────────────────────────────────────────
let State = {
  data: [],
  filtered: [],
  currentPage: 1,
  rowsPerPage: 10,
  editRow: null,
  charts: {},
  refreshTimer: null,
  filterMonth: '',
  filterYear: '',
  filterPlatform: '',
  searchQ: '',
  darkMode: true,
};

// ── Utility ─────────────────────────────────────────────────
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const fmt = n => Number(n || 0).toLocaleString('id-ID');
const today = () => new Date().toLocaleDateString('id-ID', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ── Bootstrap ────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  if (!isLoggedIn()) { window.location.href = 'login.html'; return; }
  initTheme();
  initNav();
  initSidebar();
  initTopbar();
  loadData();
  startAutoRefresh();
  initFormDatetime();
  setInterval(initFormDatetime, 1000);
});

// ── Auth ─────────────────────────────────────────────────────
function isLoggedIn() {
  return sessionStorage.getItem('imc_auth') === '1' || localStorage.getItem('imc_auth') === '1';
}

function logout() {
  sessionStorage.removeItem('imc_auth');
  localStorage.removeItem('imc_auth');
  window.location.href = 'login.html';
}

// ── Theme ────────────────────────────────────────────────────
function initTheme() {
  State.darkMode = localStorage.getItem('imc_theme') !== 'light';
  applyTheme();
}

function applyTheme() {
  document.body.classList.toggle('light-mode', !State.darkMode);
  const btn = $('#themeToggle');
  if (btn) btn.innerHTML = State.darkMode
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
}

function toggleTheme() {
  State.darkMode = !State.darkMode;
  localStorage.setItem('imc_theme', State.darkMode ? 'dark' : 'light');
  applyTheme();
}

// ── Sidebar & Nav ─────────────────────────────────────────────
function initNav() {
  $$('.nav-item[data-page]').forEach(el => {
    el.addEventListener('click', () => {
      const page = el.dataset.page;
      showPage(page);
      closeSidebar();
    });
  });
}

function showPage(id) {
  $$('.page').forEach(p => p.classList.remove('active'));
  $$('.nav-item').forEach(n => n.classList.remove('active'));
  const pg = $(`#page-${id}`);
  const nav = $(`.nav-item[data-page="${id}"]`);
  if (pg) pg.classList.add('active');
  if (nav) nav.classList.add('active');
  // Update topbar title
  const titles = { dashboard:'Dashboard', input:'Input Konten', data:'Data Konten', ranking:'Ranking Konten', analytics:'Analytics' };
  if ($('#pageTitle')) $('#pageTitle').textContent = titles[id] || id;
  if (id === 'analytics') renderCharts();
  if (id === 'ranking') renderRanking();
  if (id === 'data') renderTable();
}

function initSidebar() {
  const ham = $('#hamburger');
  const overlay = $('#sidebarOverlay');
  if (ham) ham.addEventListener('click', () => { $('#sidebar').classList.toggle('open'); overlay.classList.toggle('show'); });
  if (overlay) overlay.addEventListener('click', closeSidebar);
}

function closeSidebar() {
  $('#sidebar')?.classList.remove('open');
  $('#sidebarOverlay')?.classList.remove('show');
}

function initTopbar() {
  $('#themeToggle')?.addEventListener('click', toggleTheme);
  $('#logoutBtn')?.addEventListener('click', logout);
  $('#refreshBtn')?.addEventListener('click', () => loadData(true));
}

// ── Data Loading ──────────────────────────────────────────────
async function loadData(showLoading = false) {
  if (showLoading) showSwalLoading('Memuat data...');
  try {
    const res = await fetch(`${CFG.api}?sheet=${encodeURIComponent(CFG.sheet)}`);
    if (!res.ok) throw new Error('Gagal mengambil data');
    const raw = await res.json();
    State.data = raw.map(normalizeRow);
    updateLastRefresh();
    renderDashboard();
    renderTable();
    if ($('#page-ranking')?.classList.contains('active')) renderRanking();
    if ($('#page-analytics')?.classList.contains('active')) renderCharts();
    if (showLoading) Swal.close();
  } catch (e) {
    if (showLoading) Swal.close();
    Swal.fire({ icon:'error', title:'Gagal Memuat', text: e.message, background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8' });
  }
}

function normalizeRow(r) {
  const link = r['Link Konten'] || r['link konten'] || r['link'] || '';
  const platform = link.includes('tiktok') ? 'TikTok' : 'Instagram';
  return {
    tanggal: r['Tanggal'] || r['tanggal'] || '',
    link: link,
    judul: r['Judul Konten'] || r['judul konten'] || r['judul'] || '',
    view: parseInt(r['View'] || r['view'] || 0),
    storyIg: parseInt(r['Story Ig'] || r['Story IG'] || r['story_ig'] || 0),
    storyTk: parseInt(r['Story Tk'] || r['Story TK'] || r['story_tk'] || 0),
    platform: r['Platform'] || r['platform'] || platform,
  };
}

function updateLastRefresh() {
  const el = $('#lastRefresh');
  if (el) el.textContent = 'Update: ' + today();
}

function startAutoRefresh() {
  State.refreshTimer = setInterval(() => loadData(), CFG.refreshInterval);
}

// ── Dashboard ─────────────────────────────────────────────────
function renderDashboard() {
  const d = State.data;
  const now = new Date();
  const thisMonth = now.getMonth() + 1;
  const thisYear = now.getFullYear();
  const todayStr = now.toLocaleDateString('id-ID');

  const ig = d.filter(r => r.platform === 'Instagram');
  const tk = d.filter(r => r.platform === 'TikTok');
  const monthData = d.filter(r => {
    const dt = parseTanggal(r.tanggal);
    return dt && dt.getMonth()+1 === thisMonth && dt.getFullYear() === thisYear;
  });
  const todayData = d.filter(r => {
    const dt = parseTanggal(r.tanggal);
    return dt && dt.toLocaleDateString('id-ID') === todayStr;
  });

  const totalViewBulanan = monthData.reduce((s, r) => s + r.view, 0);
  const totalViewHarian = todayData.reduce((s, r) => s + r.view, 0);
  const totalStoryIg = d.reduce((s, r) => s + r.storyIg, 0);
  const totalStoryTk = d.reduce((s, r) => s + r.storyTk, 0);
  const storyHariIni = todayData.reduce((s, r) => s + r.storyIg + r.storyTk, 0);

  // Stat cards
  setEl('statTotalIg', fmt(ig.length));
  setEl('statTotalTk', fmt(tk.length));
  setEl('statStoryIg', fmt(totalStoryIg));
  setEl('statStoryTk', fmt(totalStoryTk));
  setEl('statViewHarian', fmt(totalViewHarian));
  setEl('statViewBulanan', fmt(totalViewBulanan));
  setEl('statStoryHariIni', fmt(storyHariIni));
  setEl('statTotalKonten', fmt(d.length));

  // Target section
  const sisaBulanan = CFG.targetBulanan - totalViewBulanan;
  const pctBulanan = Math.min((totalViewBulanan / CFG.targetBulanan) * 100, 100);
  const sisaHarian = CFG.targetHarian - totalViewHarian;
  const pctHarian = Math.min((totalViewHarian / CFG.targetHarian) * 100, 100);

  setEl('targetBulanan', fmt(CFG.targetBulanan));
  setEl('pencapaianBulanan', fmt(totalViewBulanan));
  setEl('sisaBulanan', fmt(Math.abs(sisaBulanan)));
  setEl('pctBulanan', pctBulanan.toFixed(1) + '%');
  setEl('targetHarian', fmt(CFG.targetHarian));
  setEl('pencapaianHarian', fmt(totalViewHarian));
  setEl('sisaHarian', fmt(Math.abs(sisaHarian)));

  const barB = $('#progressBulanan');
  if (barB) barB.style.width = pctBulanan + '%';
  const barH = $('#progressHarian');
  if (barH) barH.style.width = pctHarian + '%';

  // Status badges
  const statusBulanan = getStatus(pctBulanan);
  const statusHarian = getStatus(pctHarian);
  setStatusBadge('statusBulanan', statusBulanan);
  setStatusBadge('statusHarian', statusHarian);
}

function getStatus(pct) {
  if (pct >= 120) return { cls: 'status-excellent', label: '🚀 Excellent', icon: '🚀' };
  if (pct >= 100) return { cls: 'status-achieved', label: '✅ Target Tercapai' };
  if (pct >= 50) return { cls: 'status-progress', label: '⏳ On Progress' };
  return { cls: 'status-missed', label: '❌ Missed Target' };
}

function setStatusBadge(id, status) {
  const el = $(`#${id}`);
  if (!el) return;
  el.className = 'status-badge ' + status.cls;
  el.textContent = status.label;
}

function setEl(id, val) {
  const el = $(`#${id}`);
  if (el) el.textContent = val;
}

// ── Table Rendering ───────────────────────────────────────────
function applyFilters() {
  let arr = [...State.data];
  if (State.filterMonth) arr = arr.filter(r => {
    const dt = parseTanggal(r.tanggal);
    return dt && String(dt.getMonth()+1).padStart(2,'0') === State.filterMonth;
  });
  if (State.filterYear) arr = arr.filter(r => {
    const dt = parseTanggal(r.tanggal);
    return dt && String(dt.getFullYear()) === State.filterYear;
  });
  if (State.filterPlatform) arr = arr.filter(r => r.platform === State.filterPlatform);
  if (State.searchQ) {
    const q = State.searchQ.toLowerCase();
    arr = arr.filter(r => r.judul.toLowerCase().includes(q) || r.link.toLowerCase().includes(q));
  }
  State.filtered = arr;
  State.currentPage = 1;
}

function renderTable() {
  applyFilters();
  const arr = State.filtered;
  const start = (State.currentPage - 1) * State.rowsPerPage;
  const slice = arr.slice(start, start + State.rowsPerPage);
  const tbody = $('#tableBody');
  if (!tbody) return;

  if (!slice.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--c-text-3)">Tidak ada data ditemukan</td></tr>`;
    renderPagination(0);
    return;
  }

  tbody.innerHTML = slice.map((r, i) => {
    const idx = start + i;
    const globalIdx = State.data.indexOf(r);
    const platBadge = r.platform === 'TikTok'
      ? `<span class="platform-badge platform-tt">TikTok</span>`
      : `<span class="platform-badge platform-ig">Instagram</span>`;
    return `<tr>
      <td>${start + i + 1}</td>
      <td style="font-size:11px;color:var(--c-text-3)">${r.tanggal.substring(0,16)}</td>
      <td>${platBadge}</td>
      <td><a href="${r.link}" target="_blank" class="text-accent truncate" title="${r.link}">${r.link.replace('https://','').substring(0,35)}…</a></td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${r.judul}">${r.judul}</td>
      <td class="font-display fw-bold text-accent">${fmt(r.view)}</td>
      <td>${r.storyIg || '-'}</td>
      <td>
        <div class="flex gap-2">
          <button class="btn btn-glass btn-sm" onclick="editRow(${globalIdx})">✏️</button>
          <button class="btn btn-danger btn-sm" onclick="deleteRow(${globalIdx})">🗑️</button>
        </div>
      </td>
    </tr>`;
  }).join('');

  setEl('tableInfo', `Menampilkan ${start+1}–${Math.min(start+slice.length, arr.length)} dari ${arr.length} data`);
  renderPagination(arr.length);
}

function renderPagination(total) {
  const pages = Math.ceil(total / State.rowsPerPage);
  const el = $('#pagination');
  if (!el) return;
  if (pages <= 1) { el.innerHTML = ''; return; }
  let html = '';
  for (let i = 1; i <= pages; i++) {
    html += `<button class="page-btn ${i===State.currentPage?'active':''}" onclick="gotoPage(${i})">${i}</button>`;
  }
  el.innerHTML = html;
}

window.gotoPage = function(p) {
  State.currentPage = p;
  renderTable();
};

// ── Filter events ─────────────────────────────────────────────
window.initTableFilters = function() {
  $('#filterMonth')?.addEventListener('change', e => { State.filterMonth = e.target.value; renderTable(); });
  $('#filterYear')?.addEventListener('change', e => { State.filterYear = e.target.value; renderTable(); });
  $('#filterPlatform')?.addEventListener('change', e => { State.filterPlatform = e.target.value; renderTable(); });
  $('#tableSearch')?.addEventListener('input', e => { State.searchQ = e.target.value; renderTable(); });
  $('#exportExcel')?.addEventListener('click', exportExcel);
};

// ── Export ────────────────────────────────────────────────────
function exportExcel() {
  const arr = State.filtered;
  const rows = [['Tanggal','Platform','Link','Judul','View','Story IG','Story TK']];
  arr.forEach(r => rows.push([r.tanggal, r.platform, r.link, r.judul, r.view, r.storyIg, r.storyTk]));
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'IMC_Konten.csv'; a.click();
  URL.revokeObjectURL(url);
}

// ── Form ──────────────────────────────────────────────────────
function initFormDatetime() {
  const el = $('#inputTanggal');
  if (el && !State.editRow) {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    el.value = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }
}

window.submitForm = async function() {
  const data = getFormData();
  if (!data.judul || !data.link) {
    Swal.fire({ icon:'warning', title:'Form Tidak Lengkap', text:'Judul dan Link Konten wajib diisi!', background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8' });
    return;
  }

  if (State.editRow !== null) {
    await updateRow(data);
  } else {
    await createRow(data);
  }
};

function getFormData() {
  const tgl = $('#inputTanggal')?.value || '';
  // Format tanggal like spreadsheet: DD/MM/YYYY HH:MM:SS
  let tanggalFormatted = tgl;
  if (tgl) {
    const dt = new Date(tgl);
    const pad = n => String(n).padStart(2,'0');
    tanggalFormatted = `${pad(dt.getDate())}/${pad(dt.getMonth()+1)}/${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
  }
  return {
    Tanggal: tanggalFormatted,
    'Link Konten': $('#inputLink')?.value?.trim() || '',
    'Judul Konten': $('#inputJudul')?.value?.trim() || '',
    Platform: $('#inputPlatform')?.value || 'Instagram',
    View: $('#inputView')?.value || '0',
    'Story Ig': $('#inputStoryIg')?.value || '0',
    'Story Tk': $('#inputStoryTk')?.value || '0',
    link: $('#inputLink')?.value?.trim() || '',
    judul: $('#inputJudul')?.value?.trim() || '',
  };
}

async function createRow(data) {
  showSwalLoading('Menyimpan data...');
  try {
    const payload = {
      Tanggal: data.Tanggal,
      'Link Konten': data['Link Konten'],
      'Judul Konten': data['Judul Konten'],
      View: data.View,
      'Story Ig': data['Story Ig'],
      'Story Tk': data['Story Tk'],
    };
    const res = await fetch(`${CFG.api}?sheet=${encodeURIComponent(CFG.sheet)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [payload] }),
    });
    if (!res.ok) throw new Error('Gagal menyimpan');
    Swal.fire({ icon:'success', title:'Berhasil!', text:'Data konten berhasil disimpan.', background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8', timer:2000 });
    resetForm();
    await loadData();
  } catch (e) {
    Swal.fire({ icon:'error', title:'Gagal Menyimpan', text: e.message, background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8' });
  }
}

async function updateRow(data) {
  const original = State.data[State.editRow];
  showSwalLoading('Memperbarui data...');
  try {
    const payload = {
      'Judul Konten': data['Judul Konten'],
      'Link Konten': data['Link Konten'],
      View: data.View,
      'Story Ig': data['Story Ig'],
      'Story Tk': data['Story Tk'],
    };
    // PATCH by Tanggal column
    const encodedKey = encodeURIComponent('Tanggal');
    const encodedVal = encodeURIComponent(original.tanggal);
    const res = await fetch(`${CFG.api}/${encodedKey}/${encodedVal}?sheet=${encodeURIComponent(CFG.sheet)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: payload }),
    });
    if (!res.ok) throw new Error('Gagal memperbarui');
    Swal.fire({ icon:'success', title:'Diperbarui!', text:'Data berhasil diperbarui.', background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8', timer:2000 });
    State.editRow = null;
    resetForm();
    await loadData();
  } catch (e) {
    Swal.fire({ icon:'error', title:'Gagal Update', text: e.message, background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8' });
  }
}

window.editRow = function(idx) {
  const r = State.data[idx];
  if (!r) return;
  State.editRow = idx;
  showPage('input');

  // Fill form
  $('#inputLink').value = r.link;
  $('#inputJudul').value = r.judul;
  $('#inputView').value = r.view;
  $('#inputStoryIg').value = r.storyIg;
  $('#inputStoryTk').value = r.storyTk;
  $('#inputPlatform').value = r.platform;

  // Set title
  const h = $('#formTitle');
  if (h) h.textContent = '✏️ Edit Konten';
  const btn = $('#submitBtn');
  if (btn) btn.textContent = 'Update Data';
};

window.deleteRow = async function(idx) {
  const r = State.data[idx];
  if (!r) return;
  const result = await Swal.fire({
    icon: 'warning',
    title: 'Hapus Konten?',
    html: `Yakin ingin menghapus:<br><b>${r.judul}</b>`,
    showCancelButton: true,
    confirmButtonText: 'Ya, Hapus!',
    cancelButtonText: 'Batal',
    confirmButtonColor: '#f87171',
    cancelButtonColor: '#64748b',
    background: 'rgba(13,31,60,0.97)',
    color: '#f0f8ff',
  });
  if (!result.isConfirmed) return;
  showSwalLoading('Menghapus data...');
  try {
    const encodedKey = encodeURIComponent('Tanggal');
    const encodedVal = encodeURIComponent(r.tanggal);
    const res = await fetch(`${CFG.api}/${encodedKey}/${encodedVal}?sheet=${encodeURIComponent(CFG.sheet)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Gagal menghapus');
    Swal.fire({ icon:'success', title:'Dihapus!', text:'Data berhasil dihapus.', background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8', timer:2000 });
    await loadData();
  } catch (e) {
    Swal.fire({ icon:'error', title:'Gagal Hapus', text: e.message, background:'rgba(13,31,60,0.95)', color:'#f0f8ff', confirmButtonColor:'#00b4d8' });
  }
};

window.resetForm = function() {
  $$('#formKonten input, #formKonten select, #formKonten textarea').forEach(el => el.value = el.type === 'number' ? '0' : '');
  State.editRow = null;
  const h = $('#formTitle');
  if (h) h.textContent = '➕ Tambah Konten Baru';
  const btn = $('#submitBtn');
  if (btn) btn.textContent = '💾 Simpan Data';
  initFormDatetime();
};

// ── Ranking ───────────────────────────────────────────────────
function renderRanking() {
  const ig = State.data.filter(r => r.platform === 'Instagram').sort((a,b) => b.view - a.view).slice(0, 10);
  const tk = State.data.filter(r => r.platform === 'TikTok').sort((a,b) => b.view - a.view).slice(0, 10);

  renderRankList('rankIG', ig);
  renderRankList('rankTK', tk);
}

function renderRankList(id, arr) {
  const el = $(`#${id}`);
  if (!el) return;
  el.innerHTML = arr.map((r, i) => {
    const n = i + 1;
    const numCls = n === 1 ? 'rank-1' : n === 2 ? 'rank-2' : n === 3 ? 'rank-3' : 'rank-other';
    const medal = n === 1 ? '🥇' : n === 2 ? '🥈' : n === 3 ? '🥉' : n;
    return `<div class="rank-item">
      <span class="rank-num ${numCls}">${medal}</span>
      <div class="rank-info">
        <div class="rank-title" title="${r.judul}">${r.judul || 'No title'}</div>
        <div class="rank-meta">${r.tanggal?.substring(0, 10) || ''}</div>
      </div>
      <span class="rank-views">${fmt(r.view)}</span>
    </div>`;
  }).join('') || '<p class="text-muted" style="padding:16px;text-align:center">Tidak ada data</p>';
}

// ── Charts ────────────────────────────────────────────────────
function renderCharts() {
  renderDailyChart();
  renderMonthlyChart();
  renderPieChart();
  renderPlatformBar();
}

function getChartColors() {
  return {
    cyan: 'rgba(0,212,255,',
    green: 'rgba(34,211,165,',
    yellow: 'rgba(251,191,36,',
    pink: 'rgba(244,114,182,',
    text: getComputedStyle(document.documentElement).getPropertyValue('--c-text-3').trim() || 'rgba(255,255,255,0.5)',
    grid: 'rgba(255,255,255,0.05)',
  };
}

function renderDailyChart() {
  const now = new Date();
  const thisMonth = now.getMonth();
  const thisYear = now.getFullYear();
  const daysInMonth = new Date(thisYear, thisMonth + 1, 0).getDate();

  const dailyViews = Array(daysInMonth).fill(0);
  State.data.forEach(r => {
    const dt = parseTanggal(r.tanggal);
    if (dt && dt.getMonth() === thisMonth && dt.getFullYear() === thisYear) {
      const day = dt.getDate() - 1;
      if (day >= 0 && day < daysInMonth) dailyViews[day] += r.view;
    }
  });

  const labels = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const ctx = document.getElementById('chartDaily');
  if (!ctx) return;

  if (State.charts.daily) State.charts.daily.destroy();
  State.charts.daily = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'View Harian',
        data: dailyViews,
        borderColor: 'rgba(0,212,255,1)',
        backgroundColor: 'rgba(0,212,255,0.08)',
        borderWidth: 2.5,
        pointBackgroundColor: 'rgba(0,212,255,1)',
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.4,
      }]
    },
    options: chartOptions('View per Hari (Bulan Ini)'),
  });
}

function renderMonthlyChart() {
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const thisYear = new Date().getFullYear();
  const monthViews = Array(12).fill(0);
  State.data.forEach(r => {
    const dt = parseTanggal(r.tanggal);
    if (dt && dt.getFullYear() === thisYear) monthViews[dt.getMonth()] += r.view;
  });

  const ctx = document.getElementById('chartMonthly');
  if (!ctx) return;
  if (State.charts.monthly) State.charts.monthly.destroy();
  State.charts.monthly = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [{
        label: 'Total View Bulanan',
        data: monthViews,
        backgroundColor: months.map((_, i) => `rgba(0,${100+i*12},${200+i*5},0.6)`),
        borderColor: 'rgba(0,212,255,0.8)',
        borderWidth: 1,
        borderRadius: 8,
      }]
    },
    options: chartOptions('View Bulanan ' + thisYear),
  });
}

function renderPieChart() {
  const ig = State.data.filter(r => r.platform === 'Instagram').reduce((s,r) => s + r.view, 0);
  const tk = State.data.filter(r => r.platform === 'TikTok').reduce((s,r) => s + r.view, 0);

  const ctx = document.getElementById('chartPie');
  if (!ctx) return;
  if (State.charts.pie) State.charts.pie.destroy();
  State.charts.pie = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Instagram', 'TikTok'],
      datasets: [{
        data: [ig, tk],
        backgroundColor: ['rgba(251,146,60,0.7)', 'rgba(0,212,255,0.7)'],
        borderColor: ['rgba(251,146,60,1)', 'rgba(0,212,255,1)'],
        borderWidth: 2,
        hoverOffset: 8,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#94a3b8', padding: 16 } },
        title: { display: true, text: 'Distribusi View Platform', color: '#94a3b8' },
      },
      cutout: '70%',
    }
  });
}

function renderPlatformBar() {
  const igCount = State.data.filter(r => r.platform === 'Instagram').length;
  const tkCount = State.data.filter(r => r.platform === 'TikTok').length;
  const igViews = State.data.filter(r => r.platform === 'Instagram').reduce((s,r) => s + r.view, 0);
  const tkViews = State.data.filter(r => r.platform === 'TikTok').reduce((s,r) => s + r.view, 0);

  const ctx = document.getElementById('chartPlatform');
  if (!ctx) return;
  if (State.charts.platform) State.charts.platform.destroy();
  State.charts.platform = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Instagram', 'TikTok'],
      datasets: [
        { label: 'Jumlah Konten', data: [igCount, tkCount], backgroundColor: ['rgba(251,146,60,0.6)', 'rgba(0,212,255,0.6)'], borderRadius: 8 },
        { label: 'Total View', data: [igViews, tkViews], backgroundColor: ['rgba(251,146,60,0.3)', 'rgba(0,212,255,0.3)'], borderRadius: 8, yAxisID: 'y1' },
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: '#94a3b8' } },
        title: { display: true, text: 'Perbandingan Platform', color: '#94a3b8' },
      },
      scales: {
        x: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y1: { position: 'right', ticks: { color: '#64748b' }, grid: { drawOnChartArea: false } },
      }
    }
  });
}

function chartOptions(title) {
  return {
    responsive: true,
    plugins: {
      legend: { display: false },
      title: { display: true, text: title, color: '#94a3b8', font: { size: 13 } },
    },
    scales: {
      x: { ticks: { color: '#64748b', maxTicksLimit: 10 }, grid: { color: 'rgba(255,255,255,0.04)' } },
      y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.04)' } },
    }
  };
}

// ── Helpers ───────────────────────────────────────────────────
function parseTanggal(str) {
  if (!str) return null;
  // Try DD/MM/YYYY HH:MM:SS
  const m = str.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[3], +m[2]-1, +m[1], +(m[4]||0), +(m[5]||0), +(m[6]||0));
  // Fallback
  const dt = new Date(str);
  return isNaN(dt) ? null : dt;
}

function showSwalLoading(msg = 'Memuat...') {
  Swal.fire({
    title: msg,
    allowOutsideClick: false,
    background: 'rgba(13,31,60,0.97)',
    color: '#f0f8ff',
    didOpen: () => Swal.showLoading(),
  });
}

// Expose for HTML
window.showPage = showPage;
window.toggleTheme = toggleTheme;
window.logout = logout;
window.submitForm = submitForm;
window.resetForm = resetForm;
window.initTableFilters = initTableFilters;
