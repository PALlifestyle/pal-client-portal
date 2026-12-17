/* PAL app · 11-functions.js · function definitions only (nothing runs here)
   Sections: start (core: constants, login, dashboards) ... start (core: constants, login, dashboards)
   Part of the former js/part02.js; load order matters (see index.html). */

/* ===== start (core: constants, login, dashboards) ===== */


function goToStaffTab(tabName) {
  const btn = document.querySelector(`#staffNav .nav-item-btn[onclick*="'${tabName}'"]`);
  showTab(tabName, btn);
}
  async function refreshClientNames() {
  try {
    const rows = await fetchSheet('Clients');
    const updated = {};
    rows.forEach(r => {
      const id = r.c[0]?.v;
      const name = r.c[1]?.v;
      if (id) updated[id] = name || id;
    });
    CLIENT_NAMES = updated;
  } catch(e) { /* keep existing list if this fails */ }
}
async function loadStaffPermissions(staffId) {
  STAFF_PERMS = { allowedClients: 'ALL', role: 'Admin' };
  try {
    const rows = await fetchSheet('Staff');
    for (const row of rows) {
      const rowId = row.c[0]?.v?.toString().trim();
      if (rowId === staffId) {
        const allowed = row.c[3]?.v?.toString().trim() || 'ALL';
        const role    = row.c[4]?.v?.toString().trim() || 'Admin';
        STAFF_PERMS = { allowedClients: allowed, role: role };
        break;
      }
    }
  } catch(e) { /* mantém acesso total se falhar */ }
}

// ── HELPERS ───────────────────────────────────────────────────────
function decimalToHHMM(h) {
  if (!h && h !== 0) return '0:00';
  const hrs = Math.floor(h);
  const min = Math.round((h - hrs) * 60);
  return hrs + ':' + String(min).padStart(2,'0');
}
function formatDateTimeStamp() {
  const n = new Date();
  const d = String(n.getDate()).padStart(2,'0');
  const m = String(n.getMonth()+1).padStart(2,'0');
  let h = n.getHours(); const mi = String(n.getMinutes()).padStart(2,'0');
  const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${d}/${m}/${n.getFullYear()} ${String(h).padStart(2,'0')}:${mi} ${ap}`;
}
function formatDateTime() { return formatDateTimeStamp(); }
function formatDateOnly(date) {
  if (!date) return '';
  const d = String(date.getDate()).padStart(2,'0');
  const m = String(date.getMonth()+1).padStart(2,'0');
  return `${d}/${m}/${date.getFullYear()}`;
}
function formatDateToAU(date) { return formatDateOnly(date); }
function formatDate(dateVal) {
  if (!dateVal) return '';
  if (typeof dateVal === 'string' && dateVal.includes('Date')) {
    const p = dateVal.match(/\d+/g);
    if (p) return new Date(+p[0],+p[1],+p[2]).toLocaleDateString('en-AU');
  }
  if (dateVal instanceof Date) return dateVal.toLocaleDateString('en-AU');
  return dateVal;
}
function parseRowDate(cell) {
  if (!cell) return null;
  const v = cell.v; const f = cell.f;
  if (v && typeof v === 'string' && v.includes('Date')) {
    const p = v.match(/\d+/g);
    if (p) return new Date(+p[0],+p[1],+p[2]);
  }
  if (f) { const d = new Date(f); if (!isNaN(d)) return d; }
  return null;
}
function parseAUDate(str) {
  if (!str) return null;
  const s = str.toString().trim().split('/');
  if (s.length === 3) {
    const d = new Date(+s[2], +s[1]-1, +s[0]);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}
function formatCellDate(cell) {
  if (!cell) return '';
  if (cell.f) return cell.f;
  if (cell.v) { const d = parseRowDate(cell); return d ? formatDateOnly(d) : cell.v.toString(); }
  return '';
}
function getTaskStatusClass(s) {
  const m = {'To Do':'task-status-todo','Ongoing':'task-status-ongoing',
    'Waiting':'task-status-waiting','Skip':'task-status-skip','Done':'task-status-done'};
  return m[s] || 'task-status-todo';
}
async function fetchSheet(sheet) {
  const res  = await fetch(`${API_URL}&sheet=${encodeURIComponent(sheet)}&t=${Date.now()}`);
  const text = await res.text();
  const json = JSON.parse(text.substring(47).slice(0,-2));
  return json.table.rows;
}
function postNoWait(body) {
  fetch(SCRIPT_URL, {
    method:'POST', mode:'no-cors',
    headers:{'Content-Type':'application/json'},
    body: JSON.stringify(body)
  }).catch(()=>{});
}
async function postToScript(body) {
  return fetch(SCRIPT_URL, {
    method:'POST',
    headers:{'Content-Type':'text/plain;charset=utf-8'},
    body: JSON.stringify(body)
  });
}
async function handleGoogleCredential(response) {
  const loadEl  = document.getElementById('loginLoading');
  const errorEl = document.getElementById('loginError');
  loadEl.textContent = 'Verifying with Google...';
  errorEl.textContent = '';
  try {
    const payload     = JSON.parse(atob(response.credential.split('.')[1]));
    const googleEmail = payload.email.toLowerCase().trim();
    const rows = await fetchSheet('Clients');
    let found = null;
    for (const row of rows) {
      const rowEmail = row.c[2]?.v?.toString().toLowerCase().trim();
      if (rowEmail === googleEmail) {
        found = { id:row.c[0]?.v, name:row.c[1]?.v,
          bonus:row.c[8]?.v||0, discount:row.c[9]?.v||0,
          profilePhoto:row.c[11]?.v||'', startDate:row.c[5]?.f||row.c[5]?.v||'' };
        break;
      }
    }
    loadEl.textContent = '';
    if (found) {
      sessionStorage.setItem('clientId',     found.id);
      sessionStorage.setItem('clientName',   found.name);
      sessionStorage.setItem('bonus',        found.bonus);
      sessionStorage.setItem('discount',     found.discount);
      sessionStorage.setItem('profilePhoto', found.profilePhoto);
      sessionStorage.setItem('startDate',    found.startDate);
      if (STAFF_IDS.includes(found.id)) showStaffDashboard(found.id, found.name);
      else showDashboard(found.id, found.name);
    } else {
      errorEl.textContent = 'This Google account is not registered as a PAL client.';
    }
  } catch(e) {
    loadEl.textContent  = '';
    errorEl.textContent = 'Google login failed. Please try email/password.';
  }
}

// ── LOGIN ─────────────────────────────────────────────────────────
async function login() {
  const email    = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value.trim();
  const errorEl  = document.getElementById('loginError');
  const loadEl   = document.getElementById('loginLoading');
  errorEl.textContent = ''; loadEl.textContent = 'Verifying...';
  try {
    const rows = await fetchSheet('Clients');
    let found = null;
    for (const row of rows) {
      const rowEmail = row.c[2]?.v?.toString().toLowerCase().trim();
      const rowPass  = row.c[6]?.v?.toString().trim();
      if (rowEmail === email && rowPass === password) {
        found = { id:row.c[0]?.v, name:row.c[1]?.v,
          bonus:row.c[8]?.v||0, discount:row.c[9]?.v||0,
          profilePhoto:row.c[11]?.v||'', startDate:row.c[5]?.f||row.c[5]?.v||'' };
        break;
      }
    }
    loadEl.textContent = '';
    if (found) {
      sessionStorage.setItem('clientId',     found.id);
      sessionStorage.setItem('clientName',   found.name);
      sessionStorage.setItem('bonus',        found.bonus);
      sessionStorage.setItem('discount',     found.discount);
      sessionStorage.setItem('profilePhoto', found.profilePhoto);
      sessionStorage.setItem('startDate',    found.startDate);
      if (STAFF_IDS.includes(found.id)) showStaffDashboard(found.id, found.name);
      else showDashboard(found.id, found.name);
    } else {
      errorEl.textContent = 'Incorrect email or password.';
    }
  } catch(e) {
    loadEl.textContent  = '';
    errorEl.textContent = 'Connection error. Please try again.';
  }
}
  // ── LOGOUT ────────────────────────────────────────────────────────
function logout() {
  sessionStorage.clear();
  activeTimers = {}; currentDetailClientId = '';
  Object.values(timerIntervals).forEach(i => clearInterval(i));
  timerIntervals = {};
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('appShell').style.display    = 'none';
  document.getElementById('loginEmail').value    = '';
  document.getElementById('loginPassword').value = '';
  document.getElementById('loginError').textContent = '';
  if (typeof google !== 'undefined') google.accounts.id.disableAutoSelect();
}
function showTab(tab, btn) {
  Object.values(TAB_MAP).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('active');
    if (id === 'tabMessages') el.style.display = '';
  });
  const activeEl = document.getElementById(TAB_MAP[tab]);
  if (activeEl) {
    if (tab === 'messages') {
      activeEl.style.display = 'flex';
      activeEl.classList.add('active');
    } else {
      activeEl.classList.add('active');
    }
  }
  document.querySelectorAll('.nav-item-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  closeSidebar();
  const cid = sessionStorage.getItem('clientId');
  if (tab === 'messages')       loadMessages(cid);
  if (tab === 'media')          loadMedia(cid);
    if (tab === 'requests')       { loadRequestHistory(cid); initLocationAutocomplete(); }
  if (tab === 'actionplan')     loadActionPlan(cid);
  if (tab === 'projects')       loadProjectTracker(cid, false);
  if (tab === 'invoices')       loadInvoices(cid);
  if (tab === 'schedule')       { loadSchedule(cid); loadClientCalendar(cid); }
  if (tab === 'hours')          loadHours(cid);
  if (tab === 'staffDashboard') { loadStaffKPIs(); loadActiveSessions(); loadStaffCalendar(); }
  if (tab === 'staffClients')   loadClientList();
  if (tab === 'staffProjects')  loadProjectTracker(cid, true);
  if (tab === 'staffProfile') {
    const photo = sessionStorage.getItem('profilePhoto');
    if (photo) setStaffAvatar('https://drive.google.com/thumbnail?id='+photo+'&sz=w200');
    const name = sessionStorage.getItem('clientName');
    if (name) document.getElementById('staffNameDisplay').textContent = name;
  }
}
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarOverlay').classList.add('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}
function showSubTab(id, btn) {
  ['detailMessages','detailMedia','detailTasks','detailRequests','detailSchedule']
    .forEach(s => document.getElementById(s).style.display = 'none');
  document.getElementById(id).style.display = id === 'detailMessages' ? 'flex' : 'block';
  document.querySelectorAll('.staff-sub-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const cid = currentDetailClientId;
  if (id === 'detailMessages') loadDetailMessages(cid);
  if (id === 'detailMedia')    loadDetailMedia(cid);
  if (id === 'detailTasks')    loadDetailTasks(cid);
  if (id === 'detailRequests') loadDetailRequests(cid);
  if (id === 'detailSchedule') loadDetailSchedule(cid);
}

// ── NOTIFICATIONS ─────────────────────────────────────────────────
async function checkNotifStatus() {
  try {
    if (typeof OneSignal === 'undefined') return;
    const perm = await OneSignal.Notifications.permission;
    if (!perm) document.getElementById('notifBanner').classList.remove('hidden');
  } catch(e) {}
}
async function enableNotifications() {
  try {
    OneSignalDeferred.push(async function(OS) {
      await OS.Slidedown.promptPush();
      document.getElementById('notifBanner').classList.add('hidden');
    });
  } catch(e) {}
}
  // ── SHOW DASHBOARD (client) ───────────────────────────────────────
function showDashboard(clientId, clientName) {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('appShell').style.display    = 'flex';
  document.getElementById('clientNav').classList.remove('hidden');
  document.getElementById('staffNav').classList.add('hidden');
  const first = clientName ? clientName.split(' ')[0] : 'C';
  document.getElementById('dashClientName').textContent    = clientName || 'WELCOME';
  document.getElementById('sidebarClientName').textContent = clientName || '—';
  document.getElementById('profileAvatarPlaceholder').textContent = first.charAt(0).toUpperCase();
  const photo = sessionStorage.getItem('profilePhoto');
  if (photo) setClientAvatar('https://drive.google.com/thumbnail?id='+photo+'&sz=w200');
  showTab('dashboard', document.querySelector('#clientNav .nav-item-btn'));
  loadDashboard(clientId);
  checkNotifStatus();
}

// ── SHOW STAFF DASHBOARD ──────────────────────────────────────────
async function showStaffDashboard(staffId, staffName) {
  await refreshClientNames();
  await loadStaffPermissions(staffId);
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('appShell').style.display    = 'flex';
  document.getElementById('clientNav').classList.add('hidden');
  document.getElementById('staffNav').classList.remove('hidden');
  document.getElementById('staffNameDisplay').textContent = staffName || 'PAL Staff';
  document.getElementById('staffDashNameDisplay').textContent = staffName || 'PAL Staff';
  const first = staffName ? staffName.charAt(0).toUpperCase() : 'P';
  document.getElementById('staffAvatarPlaceholder').textContent = first;
  document.getElementById('staffDashAvatarPlaceholder').textContent = first;
  const photo = sessionStorage.getItem('profilePhoto');
  if (photo) setStaffAvatar('https://drive.google.com/thumbnail?id='+photo+'&sz=w200');
  const sel = document.getElementById('notifSpecificClient');
  sel.innerHTML = '';
  Object.entries(CLIENT_NAMES).forEach(([id,name]) => {
    const o = document.createElement('option');
    o.value = id; o.textContent = name; sel.appendChild(o);
  });
  const actSel = document.getElementById('dashActivityClient');
  if (actSel) {
    actSel.innerHTML = '<option value="">Select client...</option>';
    Object.entries(CLIENT_NAMES).forEach(([id,name]) => {
      const o = document.createElement('option');
      o.value = id; o.textContent = name; actSel.appendChild(o);
    });
  }
    const calSel = document.getElementById('calApptClient');
  if (calSel) {
    calSel.innerHTML = '<option value="">Select client...</option>';
    Object.entries(CLIENT_NAMES).forEach(([id,name]) => {
      const o = document.createElement('option');
      o.value = id; o.textContent = name; calSel.appendChild(o);
    });
  }
    const projectsNavBtn = document.querySelector('#staffNav .nav-item-btn[onclick*="staffProjects"]');
  if (projectsNavBtn) projectsNavBtn.parentElement.style.display = (STAFF_PERMS.role === 'Limited') ? 'none' : '';
  const paymentsSubTab = document.querySelector('.staff-sub-tab[onclick*="detailPayments"]');
  if (paymentsSubTab) paymentsSubTab.style.display = (STAFF_PERMS.role === 'Limited') ? 'none' : '';
  showTab('staffDashboard', document.querySelector('#staffNav .nav-item-btn'));
}

// ── AVATAR HELPERS ────────────────────────────────────────────────
function setClientAvatar(src) {
  const img = document.getElementById('profileAvatarImg');
  const ph  = document.getElementById('profileAvatarPlaceholder');
  img.src = src; img.style.display = 'block'; ph.style.display = 'none';
}
function setStaffAvatar(src) {
  const img = document.getElementById('staffAvatarImg');
  const ph  = document.getElementById('staffAvatarPlaceholder');
  if (img) { img.src = src; img.style.display = 'block'; }
  if (ph)  ph.style.display = 'none';
  const img2 = document.getElementById('staffDashAvatarImg');
  const ph2  = document.getElementById('staffDashAvatarPlaceholder');
  if (img2) { img2.src = src; img2.style.display = 'block'; }
  if (ph2)  ph2.style.display = 'none';
}

// ── PROFILE PHOTO — CLIENT ────────────────────────────────────────
async function handleProfilePhotoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const clientId = sessionStorage.getItem('clientId');
  const reader = new FileReader();
  reader.onload = async function(e) {
    const base64 = e.target.result.split(',')[1];
    try {
      const res  = await postToScript({ action:'uploadPhoto', clientId,
        fileName:file.name, mimeType:file.type, fileData:base64, target:'profile' });
      const json = await res.json();
      if (json.success && json.fileId) {
        sessionStorage.setItem('profilePhoto', json.fileId);
        setClientAvatar('https://drive.google.com/thumbnail?id='+json.fileId+'&sz=w200');
      }
    } catch(e) { console.error('Photo upload error',e); }
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}

// ── PROFILE PHOTO — STAFF ─────────────────────────────────────────
async function handleStaffPhotoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const staffId   = sessionStorage.getItem('clientId') || 'STAFF001';
  const successEl = document.getElementById('staffPhotoSuccess');
  successEl.textContent = 'Uploading...';
  const reader = new FileReader();
  reader.onload = async function(e) {
    const base64 = e.target.result.split(',')[1];
    try {
      const res  = await postToScript({ action:'uploadPhoto', clientId:staffId,
        fileName:file.name, mimeType:file.type, fileData:base64, target:'profile' });
      const json = await res.json();
      if (json.success && json.fileId) {
        sessionStorage.setItem('profilePhoto', json.fileId);
        setStaffAvatar('https://drive.google.com/thumbnail?id='+json.fileId+'&sz=w200');
        successEl.textContent = 'Photo saved!';
        setTimeout(() => successEl.textContent = '', 3000);
      }
    } catch(e) { successEl.textContent = 'Upload failed.'; }
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}

// ── LOAD DASHBOARD ────────────────────────────────────────────────
function loadDashboard(clientId) {
  loadPayments(clientId);
  loadServices(clientId);
  loadJourney(clientId);
  loadFeedbackHistory(clientId);
  loadStaffProfileForClient();
}

// ── STAFF PROFILE SHOWN ON CLIENT DASHBOARD ───────────────────────
async function loadStaffProfileForClient() {
  try {
    const rows = await fetchSheet('Clients');
    for (const row of rows) {
      const id = row.c[0]?.v?.toString().trim();
      if (STAFF_IDS.includes(id)) {
        const name  = row.c[1]?.v || 'PAL Staff';
        const photo = row.c[11]?.v || '';
        const nameEl = document.getElementById('clientViewStaffName');
        const phEl   = document.getElementById('clientViewStaffPlaceholder');
        const imgEl  = document.getElementById('clientViewStaffImg');
        if (nameEl) nameEl.textContent = name;
        if (phEl)   phEl.textContent = name.charAt(0).toUpperCase();
        if (photo && imgEl) {
          imgEl.src = `https://drive.google.com/thumbnail?id=${photo}&sz=w200`;
          imgEl.style.display = 'block';
          if (phEl) phEl.style.display = 'none';
        }
        break;
      }
    }
  } catch(e) { console.log('Staff profile error:', e); }
}

// ── LOAD PAYMENTS (col: 0=rowId, 1=clientId, 2=amount, 3=dueDate, 4=paidDate, 5=status) ──
async function loadPayments(clientId) {
  try {
    const res  = await fetch(`${API_URL}&gid=${PAYMENTS_GID}&t=${Date.now()}`);
    const text = await res.text();
    const json = JSON.parse(text.substring(47).slice(0,-2));
    const rows = json.table.rows || [];
    let totalPaid=0, totalDue=0;
    let nextDue=null, nextDueLabel='';
    const history = [];
    for (const row of rows) {
      const rId = row.c[1]?.v?.toString().replace("'","").trim();
      if (rId !== clientId) continue;
      const amount   = parseFloat(row.c[2]?.v) || 0;
      const dueDate  = row.c[3]?.f || row.c[3]?.v?.toString() || '';
      const paidDate = row.c[4]?.f || row.c[4]?.v?.toString() || '';
      const status   = row.c[5]?.v?.toString() || 'Pending';
      if (status === 'Paid') totalPaid += amount;
      else totalDue += amount;
      const dp = parseAUDate(dueDate);
      if (dp && (status === 'Due' || status === 'Pending' || status === 'Upcoming')) {
        if (!nextDue || dp < nextDue) { nextDue = dp; nextDueLabel = status; }
      }
      history.push({ amount, dueDate, paidDate, status });
    }
    const bonus    = parseFloat(sessionStorage.getItem('bonus'))    || 0;
    const discount = parseFloat(sessionStorage.getItem('discount')) || 0;
    document.getElementById('sumBalance').textContent      = '$'+totalDue.toFixed(2);
    document.getElementById('sumBonus').textContent        = '$'+bonus.toFixed(2);
    document.getElementById('sumDiscount').textContent     = '$'+discount.toFixed(2);
    document.getElementById('sumNextDue').textContent      = nextDue ? formatDateOnly(nextDue) : '—';
    document.getElementById('sumNextDueBadge').textContent = nextDueLabel || '—';
    document.getElementById('sumBalanceStatus').textContent= totalDue > 0 ? 'outstanding' : 'all paid';
    const hEl = document.getElementById('paymentHistoryList');
    if (!history.length) { hEl.innerHTML='<div class="empty-state">No payments yet.</div>'; return; }
    hEl.innerHTML = '<div class="payment-history">' +
      history.slice().reverse().map(p => {
        const cls = p.status==='Paid' ? 'paid' : p.status==='Unpaid' ? 'unpaid' : 'upcoming';
        return `<div class="payment-row">
          <div class="payment-date">${p.paidDate||p.dueDate}</div>
          <div class="payment-desc">Payment</div>
          <div class="payment-amount">$${p.amount.toFixed(2)}</div>
          <div class="payment-status ${cls}">${p.status}</div>
        </div>`;
      }).join('') + '</div>';
  } catch(e) { console.error('loadPayments',e); }
}

// ── LOAD SERVICES (col: 0=id, 1=clientId, 2=date, 3=name, 5=status, 6=cost, 8=gst) ──
async function loadServices(clientId) {
  try {
    const rows = await fetchSheet('Services');
    const el   = document.getElementById('servicesList');
    const now  = new Date();
    const thisMo = now.getMonth(); const thisYr = now.getFullYear();
    let allTimeCost=0, allTimeGST=0;
    let monthCost=0, monthGST=0, monthServices=0, monthDays=0;
    const items = [];
    clientServices = [];
    for (const row of rows) {
      if (row.c[1]?.v !== clientId) continue;
      const sId   = row.c[0]?.v?.toString() || '';
      const sDate = parseRowDate(row.c[2]);
      const sName = row.c[3]?.v || 'Service';
      const status= row.c[5]?.v || '';
      const cost  = parseFloat(row.c[6]?.v) || 0;
      const gst   = parseFloat(row.c[8]?.v) || 0;
      const dateStr = row.c[2]?.f || (row.c[2]?.v ? formatDate(row.c[2].v.toString()) : '');
      allTimeCost += cost; allTimeGST += gst;
      if (sDate && sDate.getMonth()===thisMo && sDate.getFullYear()===thisYr) {
        monthCost+=cost; monthGST+=gst; monthServices++; monthDays++;
      }
      clientServices.push({ id:sId, name:sName });
      items.push({ name:sName, date:dateStr, status, cost });
    }
    document.getElementById('sumTotalCost').textContent = '$'+allTimeCost.toFixed(2);
    document.getElementById('sumTotalGST').textContent  = '$'+allTimeGST.toFixed(2);
    document.getElementById('sumPurchases').textContent = '$0.00';
    document.getElementById('monthLabel').textContent   = now.toLocaleString('default',{month:'long'}).toUpperCase();
    document.getElementById('monthServices').textContent= monthServices;
    document.getElementById('monthCost').textContent    = '$'+monthCost.toFixed(2);
    document.getElementById('monthGST').textContent     = '$'+monthGST.toFixed(2);
    document.getElementById('monthDays').textContent    = monthDays;
    if (!items.length) { el.innerHTML='<div class="empty-state">No services yet.</div>'; return; }
    el.innerHTML = items.map(s => `
      <div class="service-item">
        <div class="service-name">${s.name}</div>
        <div class="service-meta">${s.date}${s.cost?' · $'+s.cost.toFixed(2):''}</div>
      </div>`).join('');
    loadFeedbackServiceOptions();
  } catch(e) { console.error('loadServices',e); }
}// ── JOURNEY ───────────────────────────────────────────────────────
async function loadJourney(clientId) {
  try {
    const rows = await fetchSheet('Relationship');
    let found = null;
    for (const row of rows) {
      if (row.c[0]?.v === clientId) {
        found = { welcome: row.c[1]?.v || '', since: row.c[2]?.v || '',
          services: row.c[3]?.v || '', note: row.c[4]?.v || '', reward: row.c[5]?.v || '' };
        break;
      }
    }
    const el = document.getElementById('journeySummary');
    if (found) {
      el.style.display = 'block';
      document.getElementById('journeySinceValue').textContent = found.since || sessionStorage.getItem('startDate') || '';
      document.getElementById('journeyNoteValue').textContent  = found.note || '';
    } else {
      const startDate = sessionStorage.getItem('startDate');
      if (startDate && startDate !== 'undefined' && startDate !== '') {
        el.style.display = 'block';
        document.getElementById('journeySinceValue').textContent = startDate;
        document.getElementById('journeyNoteValue').textContent  = '';
      }
    }
  } catch(e) { console.log('Journey error:', e); }
}

// ── FEEDBACK ──────────────────────────────────────────────────────
function loadFeedbackServiceOptions() {
  const sel = document.getElementById('dashFeedbackService');
  sel.innerHTML = '<option value="">Select a service...</option>';
  clientServices.forEach(s => {
    const o = document.createElement('option');
    o.value = s.id; o.textContent = s.name; sel.appendChild(o);
  });
}
function setDashRating(n) {
  currentDashRating = n;
  document.querySelectorAll('#dashStarsRow .star-btn').forEach((b,i) => {
    b.style.color = i < n ? '#D4A574' : '#555';
  });
}
async function submitDashFeedback() {
  const clientId   = sessionStorage.getItem('clientId');
  const rating     = currentDashRating;
  const serviceId  = document.getElementById('dashFeedbackService').value;
  const comment    = document.getElementById('dashFeedbackComment').value.trim();
  const successEl  = document.getElementById('dashFeedbackSuccess');
  if (!rating) { successEl.textContent='Please select a rating.'; return; }
  const feedbackId = 'F' + Date.now();
  try {
    postNoWait({ sheet:'Feedback',
      row:[feedbackId, clientId, serviceId, rating, comment] });
    successEl.textContent = 'Thank you for your feedback!';
    currentDashRating = 0;
    setDashRating(0);
    document.getElementById('dashFeedbackComment').value = '';
    document.getElementById('dashFeedbackService').value = '';
    setTimeout(() => { successEl.textContent=''; loadFeedbackHistory(clientId); }, 2000);
  } catch(e) { successEl.textContent='Error submitting.'; }
}
async function loadFeedbackHistory(clientId) {
  const container = document.getElementById('dashFeedbackHistory');
  if (!container) return;
  try {
    const rows = await fetchSheet('Feedback');
    const history = [];
    for (const row of rows) {
      if (row.c[1]?.v === clientId) {
        history.push({ serviceId: row.c[2]?.v || '', rating: row.c[3]?.v || 0, comment: row.c[4]?.v || '' });
      }
    }
    if (!history.length) { container.innerHTML = ''; return; }
    container.innerHTML = '<div style="color:#666;font-size:0.68rem;letter-spacing:0.2em;margin:1rem 0 0.6rem;">YOUR PAST FEEDBACK</div>' +
      history.map(f => `
        <div style="background:#111;border:1px solid #2a2a2a;padding:0.8rem;margin-bottom:0.6rem;">
          <div style="color:#D4A574;font-size:0.8rem;margin-bottom:0.3rem;">${'★'.repeat(f.rating)}${'☆'.repeat(5-f.rating)}</div>
          ${f.comment ? `<div style="color:#ccc;font-size:0.8rem;">${f.comment}</div>` : ''}
        </div>`).join('');
  } catch(e) {}
}

// ── INVOICES ──────────────────────────────────────────────────────
async function loadInvoices(clientId) {
  const el = document.getElementById('invoicesList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows = await fetchSheet('Services');
    const invoicesData = [];
    for (const row of rows) {
      if (row.c[1]?.v !== clientId) continue;
      const invoice = row.c[7]?.v || '';
      if (!invoice) continue;
      const sName = row.c[3]?.v || 'Service';
      const cost  = parseFloat(row.c[6]?.v) || 0;
      const gst   = parseFloat(row.c[8]?.v) || 0;
      const dateStr = row.c[2]?.f || (row.c[2]?.v ? formatDate(row.c[2].v.toString()) : '');
      const invoiceFile = row.c[9]?.v || '';
      invoicesData.push({ invoice, cost, gst, date: dateStr, service: sName, file: invoiceFile });
    }
    if (!invoicesData.length) { el.innerHTML='<div class="empty-state">No invoices yet.</div>'; return; }
    el.innerHTML = invoicesData.map(inv => `
      <div class="invoice-item" style="background:#1a1a1a;border:1px solid #2a2a2a;padding:1rem;margin-bottom:0.6rem;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="color:#D4A574;font-size:0.85rem;margin-bottom:0.2rem;">${inv.invoice}</div>
          <div style="color:#888;font-size:0.72rem;">${inv.service} · ${inv.date} · $${inv.cost.toFixed(2)}${inv.gst ? ' (GST $' + inv.gst.toFixed(2) + ')' : ''}</div>
        </div>
        ${inv.file ? `<a href="${inv.file}" target="_blank" style="background:#D4A574;color:#1A1A1A;padding:0.4rem 0.8rem;text-decoration:none;font-family:Georgia,serif;font-size:0.72rem;letter-spacing:0.1em;white-space:nowrap;">VIEW PDF</a>` : ''}
      </div>`).join('');
  } catch(e) { el.innerHTML='<div class="empty-state">Error loading invoices.</div>'; }
}
  // ── MESSAGES ──────────────────────────────────────────────────────
function linkify(t){const e=String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');return e.replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/g,u=>{const m=u.match(/[.,!?)]+$/);const tail=m?m[0]:'';const c=tail?u.slice(0,-tail.length):u;const h=c.startsWith('http')?c:'https://'+c;return `<a href="${h}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;word-break:break-all;">${c}</a>`+tail;});} function linkify(t){const e=String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');return e.replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/g,u=>{const m=u.match(/[.,!?)]+$/);const tail=m?m[0]:'';const c=tail?u.slice(0,-tail.length):u;const h=c.startsWith('http')?c:'https://'+c;return `<a href="${h}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;word-break:break-all;">${c}</a>`+tail;});} function linkify(t){const e=String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');return e.replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/g,u=>{const m=u.match(/[.,!?)]+$/);const tail=m?m[0]:'';const c=tail?u.slice(0,-tail.length):u;const h=c.startsWith('http')?c:'https://'+c;return `<a href="${h}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;word-break:break-all;">${c}</a>`+tail;});} async function loadMessages(clientId) {
  const el = document.getElementById('messagesList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows = await fetchSheet('Messages');
    const msgs = rows.filter(r => r.c[0]?.v === clientId);
    if (!msgs.length) { el.innerHTML='<div class="empty-state">No messages yet. Say hello!</div>'; return; }
    el.innerHTML = '';
    msgs.forEach(row => {
      const from = row.c[1]?.v || '';
      const text = row.c[2]?.v || '';
      const date = row.c[3]?.v || '';
      const isClient = from !== 'PAL' && from !== 'Staff';
      const div = document.createElement('div');
      div.className = 'msg-bubble ' + (isClient ? 'msg-client' : 'msg-pal');
      div.innerHTML = `<div class="msg-text">${linkify(text)}</div><div class="msg-time">${date}</div>`;
      el.appendChild(div);
    });
    el.scrollTop = el.scrollHeight;
  } catch(e) { el.innerHTML='<div class="empty-state">Could not load messages.</div>'; }
}
async function sendMessage() {
  const clientId   = sessionStorage.getItem('clientId');
  const clientName = sessionStorage.getItem('clientName');
  const input = document.getElementById('msgInput');
  const text  = input.value.trim();
  if (!text) return;
  input.value = '';
  const ts  = formatDateTimeStamp();
  const el  = document.getElementById('messagesList');
  const div = document.createElement('div');
  div.className = 'msg-bubble msg-client';
  div.innerHTML = `<div class="msg-text">${linkify(text)}</div><div class="msg-time">${ts}</div>`;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Messages', row:[clientId, 'Client', text, ts] })
    });
  } catch(e) {}
}

// ── MEDIA ─────────────────────────────────────────────────────────
async function loadMedia(clientId) {
  const palEl    = document.getElementById('mediaPALGrid');
  const clientEl = document.getElementById('mediaClientGrid');
  palEl.innerHTML    = '<div class="empty-state" style="grid-column:span 2;">Loading...</div>';
  clientEl.innerHTML = '<div class="empty-state" style="grid-column:span 2;">Loading...</div>';
  try {
    const rows   = await fetchSheet('Media');
    const filterCat = document.getElementById('mediaCategoryFilter')?.value || '';
    let items = rows.filter(r => r.c[1]?.v === clientId);
    if (filterCat) items = items.filter(r => (r.c[5]?.v || '') === filterCat);
    items = items.slice().reverse();
    const palItems    = items.filter(r => r.c[3]?.v === 'PAL');
    const clientItems = items.filter(r => r.c[3]?.v !== 'PAL');
    function renderGrid(list, container, emptyMsg) {
      if (!list.length) {
        container.innerHTML = `<div class="empty-state" style="grid-column:span 2;">${emptyMsg}</div>`;
        return;
      }
      container.innerHTML = '';
      list.forEach(row => {
        const fileId   = row.c[0]?.v || '';
        const caption  = row.c[2]?.v || '';
        const date     = formatDate(row.c[4]?.v || '');
        const category = row.c[5]?.v || '';
        const card     = document.createElement('div');
        card.className = 'media-card';
        card.innerHTML = `
          <a href="https://drive.google.com/file/d/${fileId}/view" target="_blank">
            <img src="https://drive.google.com/thumbnail?id=${fileId}&sz=w400"
                 alt="${caption}" loading="lazy" onerror="this.style.display='none'">
          </a>
          ${caption?`<div class="media-caption">${caption}</div>`:''}
          ${category?`<div style="color:#B8875A;font-size:0.62rem;letter-spacing:0.06em;padding:0 0.5rem;">${category}</div>`:''}
          ${date?`<div class="media-date">${date}</div>`:''}`;
        container.appendChild(card);
      });
    }
    renderGrid(palItems,    palEl,    'No media from PAL yet.');
    renderGrid(clientItems, clientEl, 'No media from you yet.');
  } catch(e) {
    palEl.innerHTML = '<div class="empty-state" style="grid-column:span 2;">Error loading media.</div>';
    clientEl.innerHTML = '';
  }
}
async function handleClientMediaUpload(event) {
  const file     = event.target.files[0];
  if (!file) return;
  const clientId  = sessionStorage.getItem('clientId');
  const caption   = document.getElementById('uploadCaption').value.trim();
  const successEl = document.getElementById('mediaUploadSuccess');
  const errorEl   = document.getElementById('mediaUploadError');
  successEl.textContent = 'Uploading...'; errorEl.textContent = '';
  const reader = new FileReader();
  reader.onload = async function(e) {
    const base64 = e.target.result.split(',')[1];
    try {
      const category = document.getElementById('uploadCategory')?.value || '';
const res  = await postToScript({ action:'uploadPhoto', clientId,
  fileName:file.name, mimeType:file.type, fileData:base64,
  target:'clientMedia', caption, category, uploadedBy:'Client' });
      const json = await res.json();
      if (json.success) {
        successEl.textContent = 'Uploaded successfully!';
        document.getElementById('uploadCaption').value = '';
        setTimeout(() => { successEl.textContent=''; loadMedia(clientId); }, 2000);
      } else { errorEl.textContent='Upload failed.'; successEl.textContent=''; }
    } catch(e) { errorEl.textContent='Connection error.'; successEl.textContent=''; }
  };
  reader.readAsDataURL(file);
  event.target.value = '';
}

async function loadClientCalendar(clientId) {
  try {
    const res  = await fetch(`${SCRIPT_URL}?action=getSchedule&clientId=${encodeURIComponent(clientId)}&t=${Date.now()}`);
    const json = await res.json();
    clientCalAppts = json.data || [];
    renderClientCalGrid();
  } catch(e) {}
}

function changeClientCalMonth(delta) {
  clientCalMonthOffset += delta;
  renderClientCalGrid();
}

function renderClientCalGrid() {
  const gridEl   = document.getElementById('clientCalGrid');
  const labelEl  = document.getElementById('clientCalMonthLabel');
  const detailEl = document.getElementById('clientCalDayDetail');
  if (!gridEl) return;
  const base = new Date();
  const refMonth = new Date(base.getFullYear(), base.getMonth() + clientCalMonthOffset, 1);
  const year = refMonth.getFullYear(), month = refMonth.getMonth();
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  labelEl.textContent = monthNames[month] + ' ' + year;

  const apptsByDay = {};
  clientCalAppts.forEach(a => {
    const d = parseAUDate(a.Date || '');
    if (!d) return;
    if (d.getFullYear() === year && d.getMonth() === month) {
      const key = d.getDate();
      if (!apptsByDay[key]) apptsByDay[key] = [];
      apptsByDay[key].push(a);
    }
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  let html = ['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d => `<div class="cal-weekday">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) html += '<div class="cal-day empty"></div>';
  for (let day = 1; day <= daysInMonth; day++) {
    const isToday = isCurrentMonth && today.getDate() === day;
    const hasAppt = !!apptsByDay[day];
    html += `<div class="cal-day${isToday?' today':''}" onclick="showClientCalDay(${year},${month},${day})">
      <div class="cal-day-num">${day}</div>
      ${hasAppt ? '<div class="cal-dot"></div>' : ''}
    </div>`;
  }
  gridEl.innerHTML = html;
  detailEl.innerHTML = '';
}

function showClientCalDay(year, month, day) {
  const detailEl = document.getElementById('clientCalDayDetail');
  const dayAppts = clientCalAppts.filter(a => {
    const d = parseAUDate(a.Date || '');
    return d && d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
  });
  if (!dayAppts.length) { detailEl.innerHTML = '<div class="empty-state">No appointments this day.</div>'; return; }
  detailEl.innerHTML = dayAppts.map(a => `
    <div class="cal-appt-card">
      <div>${a.Time || ''} ${a.Type ? '— ' + a.Type : ''}</div>
      ${a.Location ? `<div>📍 ${a.Location}</div>` : ''}
      ${a.Notes ? `<div>${a.Notes}</div>` : ''}
      <div class="cal-appt-status">${a.Status || ''}</div>
    </div>`).join('');
}
    async function requestAppointment() {
  const clientId   = sessionStorage.getItem('clientId');
  const dateRaw    = document.getElementById('clientApptDate').value;
  const date       = dateRaw ? dateRaw.split('-').reverse().join('/') : '';
  const time       = document.getElementById('clientApptTime').value.trim();
  const type       = document.getElementById('clientApptType').value;
  const location   = document.getElementById('clientApptLocation').value.trim();
  const notes      = document.getElementById('clientApptNotes').value.trim();
  const successEl  = document.getElementById('clientApptSuccess');
  const errorEl    = document.getElementById('clientApptError');
  if (!date) { errorEl.textContent='Date is required.'; return; }
  errorEl.textContent=''; successEl.textContent='Sending...';
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Schedule',
        row:[clientId, date, time, type, notes, location, 'Requested', '', 'APPT'+Date.now()] })
    });
    successEl.textContent='Appointment requested! We will confirm it soon.';
    document.getElementById('clientApptDate').value='';
    document.getElementById('clientApptTime').value='';
    document.getElementById('clientApptLocation').value='';
    document.getElementById('clientApptNotes').value='';
    setTimeout(()=>{ successEl.textContent=''; loadSchedule(clientId); },2000);
  } catch(e) { errorEl.textContent='Error sending request.'; successEl.textContent=''; }
}

async function loadStaffCalendar() {
  try {
    const res  = await fetch(`${SCRIPT_URL}?action=getSchedule&t=${Date.now()}`);
    const json = await res.json();
    calAllAppts = json.data || [];
    renderCalGrid();
  } catch(e) {}
}

function changeCalMonth(delta) {
  calMonthOffset += delta;
  renderCalGrid();
}

function renderCalGrid() {
  const gridEl   = document.getElementById('calGrid');
  const labelEl  = document.getElementById('calMonthLabel');
  const detailEl = document.getElementById('calDayDetail');
  if (!gridEl) return;
  const base = new Date();
  const refMonth = new Date(base.getFullYear(), base.getMonth() + calMonthOffset, 1);
  const year = refMonth.getFullYear(), month = refMonth.getMonth();
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  labelEl.textContent = monthNames[month] + ' ' + year;

  const apptsByDay = {};
  calAllAppts.forEach(a => {
    const d = parseAUDate(a.Date || '');
    if (!d) return;
    if (d.getFullYear() === year && d.getMonth() === month) {
      const key = d.getDate();
      if (!apptsByDay[key]) apptsByDay[key] = [];
      apptsByDay[key].push(a);
    }
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  let html = ['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d => `<div class="cal-weekday">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) html += '<div class="cal-day empty"></div>';
  for (let day = 1; day <= daysInMonth; day++) {
    const isToday = isCurrentMonth && today.getDate() === day;
    const hasAppt = !!apptsByDay[day];
    html += `<div class="cal-day${isToday?' today':''}" onclick="showCalDay(${year},${month},${day})">
      <div class="cal-day-num">${day}</div>
      ${hasAppt ? '<div class="cal-dot"></div>' : ''}
    </div>`;
  }
  gridEl.innerHTML = html;
  detailEl.innerHTML = '';
}

function showCalDay(year, month, day) {
  const detailEl = document.getElementById('calDayDetail');
  const dayAppts = calAllAppts.filter(a => {
    const d = parseAUDate(a.Date || '');
    return d && d.getFullYear() === year && d.getMonth() === month && d.getDate() === day;
  });
  if (!dayAppts.length) { detailEl.innerHTML = '<div class="empty-state">No appointments this day.</div>'; return; }
  detailEl.innerHTML = dayAppts.map(a => `
    <div class="cal-appt-card">
      <div class="cal-appt-client">${CLIENT_NAMES[a.ClientID] || a.ClientID}</div>
      <div>${a.Time || ''} ${a.Type ? '— ' + a.Type : ''}</div>
      ${a.Location ? `<div>📍 ${a.Location}</div>` : ''}
      ${a.Notes ? `<div>${a.Notes}</div>` : ''}
      <div class="cal-appt-status">${a.Status || ''}</div>
    </div>`).join('');
}

function checkApptDateAvailable() {
  const dateInput = document.getElementById('calApptDate');
  const errEl = document.getElementById('calApptDateError');
  const val = dateInput.value;
  if (!val) { errEl.textContent = ''; return; }
  const [y, m, d] = val.split('-').map(Number);
  const isBooked = calAllAppts.some(a => {
    const parsed = parseAUDate(a.Date || '');
    return parsed && parsed.getFullYear() === y && parsed.getMonth() === (m - 1) && parsed.getDate() === d;
  });
  if (isBooked) {
    errEl.textContent = 'This date already has an appointment. Please choose another day.';
    dateInput.value = '';
  } else {
    errEl.textContent = '';
  }
}
  async function saveDashAppointment() {
  const clientId  = document.getElementById('calApptClient').value;
  const dateRaw   = document.getElementById('calApptDate').value;
  const date      = dateRaw ? dateRaw.split('-').reverse().join('/') : '';
  const time      = document.getElementById('calApptTime').value.trim();
  const type      = document.getElementById('calApptType').value;
  const location  = document.getElementById('calApptLocation').value.trim();
  const notes     = document.getElementById('calApptNotes').value.trim();
  const successEl = document.getElementById('calApptSuccess');
  const errorEl   = document.getElementById('calApptError');
  errorEl.textContent = ''; successEl.textContent = '';
  if (!clientId) { errorEl.textContent = 'Select a client.'; return; }
  if (!date) { errorEl.textContent = 'Date is required.'; return; }
  successEl.textContent = 'Saving...';
  try {
        await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Schedule',
        row:[clientId, date, time, type, notes, location, 'Scheduled', '', 'APPT'+Date.now()] })
    });
    (async()=>{let ok=false;try{const j=await xeroCall('supplyAct',{act:'maintScan',apptMail:1,clientId,date,time,type,location,notes});ok=!!(j&&j.success);}catch(err){}if(!ok){
    fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ action:'sendNotification', target:'specific', clientId,
        title:'Appointment Confirmed',
        message:`Your appointment on ${date} at ${time} (${type}) has been confirmed.${location ? ' Location: '+location : ''}` })
    });}})();
    successEl.textContent = 'Appointment saved!';
    document.getElementById('calApptDate').value = '';
    document.getElementById('calApptTime').value = '';
    document.getElementById('calApptLocation').value = '';
    document.getElementById('calApptNotes').value = '';
    setTimeout(() => { successEl.textContent = ''; loadStaffCalendar(); }, 2000);
  } catch(e) { errorEl.textContent = 'Error saving.'; successEl.textContent = ''; }
}
  async function loadSchedule(clientId) {
  const upEl   = document.getElementById('scheduleUpcoming');
  const pastEl = document.getElementById('schedulePast');
  upEl.innerHTML = '<div class="empty-state">Loading...</div>';
  pastEl.innerHTML = '';
  try {
    const res  = await fetch(`${SCRIPT_URL}?action=getSchedule&clientId=${encodeURIComponent(clientId)}&t=${Date.now()}`);
    const json = await res.json();
    const appts = json.data || [];
    const today = new Date(); today.setHours(0,0,0,0);
    const upcoming = appts.filter(a => { const d=parseAUDate(a.Date||''); return d&&d>=today; })
                          .sort((a,b)=>parseAUDate(a.Date)-parseAUDate(b.Date));
    const past     = appts.filter(a => { const d=parseAUDate(a.Date||''); return d&&d<today;  })
                          .sort((a,b)=>parseAUDate(b.Date)-parseAUDate(a.Date));
    const renderAppt = a => `<div class="schedule-card">
      <div class="schedule-date">📅 ${a.Date}${a.Time?' — '+a.Time:''}</div>
      <div class="schedule-type">${a.Type||''}</div>
      ${a.Location?`<div class="schedule-loc">📍 ${a.Location}</div>`:''}
      ${a.Notes?`<div class="schedule-notes">${a.Notes}</div>`:''}
    </div>`;
    upEl.innerHTML   = upcoming.length ? upcoming.map(renderAppt).join('') : '<div class="empty-state">No upcoming appointments.</div>';
    pastEl.innerHTML = past.length     ? past.map(renderAppt).join('')     : '<div class="empty-state">No past appointments.</div>';
  } catch(e) { upEl.innerHTML='<div class="empty-state">Error loading schedule.</div>'; }
}

// ── HOURS (via Apps Script) ───────────────────────────────────────
async function loadHours(clientId) {
  const totalEl  = document.getElementById('hoursTotalSummary');
  const byProjEl = document.getElementById('hoursByProject');
  byProjEl.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const res  = await fetch(`${SCRIPT_URL}?action=getTimeLog&clientId=${encodeURIComponent(clientId)}&t=${Date.now()}`);
    const json = await res.json();
    const logs = json.data || [];
    const byProject = {};
    let totalHours = 0;
    for (const log of logs) {
      const hours = parseFloat(log['Hours']) || 0;
      const key   = log['ProjectID'] || log['Service Type'] || 'General';
      if (!byProject[key]) byProject[key] = { name:key, entries:[], total:0 };
      byProject[key].entries.push({ date:log['Date']||'', type:log['Service Type']||'', hours });
      byProject[key].total += hours;
      totalHours += hours;
    }
    totalEl.innerHTML = `<div class="card" style="margin:0 1rem 1rem;">
      <div class="card-label">ALL TIME HOURS</div>
      <div class="card-value">${decimalToHHMM(totalHours)}</div>
    </div>`;
    const keys = Object.keys(byProject);
    if (!keys.length) { byProjEl.innerHTML='<div class="empty-state">No hours logged yet.</div>'; return; }
    byProjEl.innerHTML = keys.map(k => {
      const p = byProject[k];
      return `<div class="hours-project-block">
        <div class="hours-project-name">${p.name}
          <span class="hours-project-total">${decimalToHHMM(p.total)}</span>
        </div>
        ${p.entries.map(e=>`<div class="hours-entry">
          <span class="hours-date">${e.date}</span>
          <span class="hours-time">${decimalToHHMM(e.hours)}</span>
          ${e.type?`<span class="hours-note">${e.type}</span>`:''}
        </div>`).join('')}
      </div>`;
    }).join('');
  } catch(e) { byProjEl.innerHTML='<div class="empty-state">Error loading hours.</div>'; }
}
  // ── REQUESTS (col: 0=id, 1=clientId, 2=text, 3=priority, 4=date, 5=status) ─────
function reqCell(c){return c?(c.f||(c.v??'').toString()):'';} async function submitRequest(){const clientId=sessionStorage.getItem('clientId');const text=document.getElementById('requestText').value.trim();const priority=document.getElementById('requestPriority').value;const dtRaw=document.getElementById('requestDateTime').value;const location=document.getElementById('requestLocation').value.trim();const successEl=document.getElementById('requestSuccess');const errorEl=document.getElementById('requestError');errorEl.textContent='';successEl.textContent='';const details=text.replace(/^Service:.*$/m,'').trim();if(details.length<10){errorEl.textContent='Please describe what you need, with any instructions or details.';return;}if(!dtRaw){errorEl.textContent='Please choose your preferred date and time.';return;}if(new Date(dtRaw)<new Date()){errorEl.textContent='Please choose a date and time in the future.';return;}if(!location){errorEl.textContent='Please add the location.';return;}const parts=dtRaw.split('T');const requestedFor=parts[0].split('-').reverse().join('/')+' '+parts[1];successEl.textContent='Submitting...';const requestId='R'+Date.now();try{await fetch(SCRIPT_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'application/json'},body:JSON.stringify({sheet:'Requests',row:[requestId,clientId,text,priority,formatDateTimeStamp(),'New',requestedFor,location]})});successEl.textContent='Request submitted!';document.getElementById('requestText').value='';document.getElementById('requestDateTime').value='';document.getElementById('requestLocation').value='';setTimeout(()=>{successEl.textContent='';loadRequestHistory(clientId);},2000);}catch(e){errorEl.textContent='Error submitting.';successEl.textContent='';}} async function submitRequestOld() {
  const clientId  = sessionStorage.getItem('clientId');
  const text      = document.getElementById('requestText').value.trim();
  const priority  = document.getElementById('requestPriority').value;
  const datetime  = document.getElementById('requestDateTime').value.trim();
  const successEl = document.getElementById('requestSuccess');
  const errorEl   = document.getElementById('requestError');
  if (!text) { errorEl.textContent='Please describe your request.'; return; }
  errorEl.textContent=''; successEl.textContent='Submitting...';
  const requestId = 'R'+Date.now();
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Requests',
        row:[requestId, clientId, text, priority, formatDateTimeStamp(), 'New'] })
    });
    successEl.textContent = 'Request submitted!';
    document.getElementById('requestText').value    = '';
    document.getElementById('requestDateTime').value= '';
    setTimeout(() => { successEl.textContent=''; loadRequestHistory(clientId); }, 2000);
  } catch(e) { errorEl.textContent='Error submitting.'; successEl.textContent=''; }
}
function renderRequestItem(row,showClient){const text=row.c[2]?.v||'';const priority=row.c[3]?.v||'Medium';const created=reqCell(row.c[4]);const status=row.c[5]?.v||'New';const when=reqCell(row.c[6]);const where=reqCell(row.c[7]);const cid=(row.c[1]?.v||'').toString();const cls=status==='New'?'task-status-todo':status==='In Progress'?'task-status-ongoing':'task-status-done';return `<div class="request-history-item"><div class="request-history-top"><span class="task-status ${cls}">${status}</span><span class="request-priority">${priority}</span><span class="request-date">${created}</span></div>${showClient?`<div style="color:#D4A574;font-size:0.72rem;letter-spacing:0.08em;margin-bottom:0.2rem;">${CLIENT_NAMES[cid]||cid}</div>`:''}<div class="request-desc" style="white-space:pre-wrap;">${linkify(text)}</div>${when?`<div class="request-when">&#128197; ${when}</div>`:''}${where?`<div class="request-when">&#128205; ${where}</div>`:''}</div>`;} async function loadRequestHistory(clientId){const el=document.getElementById('requestHistoryList');el.innerHTML='<div class="empty-state">Loading...</div>';try{const rows=await fetchSheet('Requests');const items=rows.filter(r=>r.c[1]?.v===clientId);if(!items.length){el.innerHTML='<div class="empty-state">No requests yet.</div>';return;}el.innerHTML=items.slice().reverse().map(r=>renderRequestItem(r,false)).join('');}catch(e){el.innerHTML='<div class="empty-state">Error loading requests.</div>';}} async function loadRequestHistoryOld(clientId) {
  const el = document.getElementById('requestHistoryList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows  = await fetchSheet('Requests');
    const items = rows.filter(r => r.c[1]?.v === clientId);
    if (!items.length) { el.innerHTML='<div class="empty-state">No requests yet.</div>'; return; }
    el.innerHTML = items.slice().reverse().map(row => {
      const text     = row.c[2]?.v || '';
      const priority = row.c[3]?.v || 'Medium';
      const date     = row.c[4]?.v || '';
      const status   = row.c[5]?.v || 'New';
      const cls = status==='New' ? 'task-status-todo'
               : status==='In Progress' ? 'task-status-ongoing' : 'task-status-done';
      return `<div class="request-history-item">
        <div class="request-history-top">
          <span class="task-status ${cls}">${status}</span>
          <span class="request-priority">${priority}</span>
          <span class="request-date">${date}</span>
        </div>
        <div class="request-desc">${text}</div>
      </div>`;
    }).join('');
  } catch(e) { el.innerHTML='<div class="empty-state">Error loading requests.</div>'; }
}

async function loadActionPlan(clientId) {
  try {
    const res  = await fetch(`${API_URL}&gid=${TASKS_GID}&t=${Date.now()}`);
    const text = await res.text();
    const json = JSON.parse(text.substring(47).slice(0,-2));
    const tasks = [];
    for (const row of (json.table.rows||[])) {
      const rId = row.c[1]?.v?.toString().trim();
      if (rId !== clientId) continue;
      tasks.push({
        taskId:      (row.c[0]?.v||'').toString(),
        title:       row.c[2]?.v?.toString()||'',
        description: row.c[3]?.v?.toString()||'',
        status:      row.c[4]?.v?.toString()||'To Do',
        comment:     row.c[5]?.v?.toString()||'',
        dueDate:     row.c[6]?.f||row.c[6]?.v?.toString()||'',
        assignedTo:  (row.c[10]?.v?.toString()||'Client').trim()
      });
    }
    kanbanTasksCache = tasks;
    renderKanbanBoard('kanbanClientBoard', tasks.filter(t => t.assignedTo === 'Client'), clientId);
    renderKanbanBoard('kanbanPalBoard', tasks.filter(t => t.assignedTo === 'PAL'), clientId);
    renderTaskSummary(tasks);
  } catch(e) {
    document.getElementById('kanbanClientBoard').innerHTML = '<div class="empty-state">Error loading tasks.</div>';
  }
}

function renderKanbanBoard(containerId, tasks, clientId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = KANBAN_COLUMNS.map(col => `
    <div class="kanban-col">
      <div class="kanban-col-header" style="background:${col.color};">${col.status}</div>
      <div class="kanban-col-body" data-status="${col.status}" id="${containerId}-${col.status.replace(' ','')}">
        ${tasks.filter(t => t.status === col.status).map(t => `
          <div class="kanban-card" draggable="true" data-task-id="${t.taskId}">
            <div class="kanban-card-title">${t.title}</div>
            ${t.dueDate ? `<div class="kanban-card-due">📅 ${t.dueDate}</div>` : ''}
          </div>`).join('')}
      </div>
    </div>`).join('');
  KANBAN_COLUMNS.forEach(col => {
    const colEl = document.getElementById(`${containerId}-${col.status.replace(' ','')}`);
    if (colEl && typeof Sortable !== 'undefined') {
      new Sortable(colEl, {
        group: containerId,
        animation: 150,
        onEnd: function(evt) {
          const taskId = evt.item.dataset.taskId;
          const newStatus = evt.to.dataset.status;
          updateTaskStatusOnly(taskId, newStatus);
        }
      });
    }
  });
}

async function updateTaskStatusOnly(taskId, status) {
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ action:'updateTask', taskId, status, comment:'', updatedAt:formatDateTimeStamp() })
    });
    const task = kanbanTasksCache.find(t => t.taskId === taskId);
    if (task) task.status = status;
    renderTaskSummary(kanbanTasksCache);
  } catch(e) { alert('Error updating task. Please refresh and try again.'); }
}

function showAddTaskForm(target) {
  kanbanAddTarget = target;
  document.getElementById('addTaskFormWrap').style.display = 'flex';
  document.getElementById('newTaskTitle').focus();
}

async function saveNewTask() {
  const clientId  = sessionStorage.getItem('clientId');
  const title     = document.getElementById('newTaskTitle').value.trim();
  const dueRaw    = document.getElementById('newTaskDueDate').value;
  const dueDate   = dueRaw ? dueRaw.split('-').reverse().join('/') : '';
  const successEl = document.getElementById('newTaskSuccess');
  const errorEl   = document.getElementById('newTaskError');
  errorEl.textContent = ''; successEl.textContent = '';
  if (!title) { errorEl.textContent = 'Title is required.'; return; }
  const taskId = 'T' + Date.now();
  successEl.textContent = 'Saving...';
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Task',
        row:[taskId, clientId, title, '', 'To Do', '', dueDate, 'Client', formatDateTimeStamp(), '', kanbanAddTarget, 'Client'] })
    });
    successEl.textContent = 'Task added!';
    document.getElementById('newTaskTitle').value = '';
    document.getElementById('newTaskDueDate').value = '';
    setTimeout(() => {
      successEl.textContent = '';
      document.getElementById('addTaskFormWrap').style.display = 'none';
      loadActionPlan(clientId);
    }, 1200);
  } catch(e) { errorEl.textContent = 'Error saving task.'; successEl.textContent = ''; }
}

function renderTaskSummary(tasks) {
  const el = document.getElementById('taskSummary');
  if (!el) return;
  const today = new Date(); today.setHours(0,0,0,0);
  const overdue = tasks.filter(t => {
    if (t.status === 'Done' || t.status === 'Skip') return false;
    const d = parseAUDate(t.dueDate);
    return d && d < today;
  });
  if (!overdue.length) { el.innerHTML = '<div class="empty-state">No overdue tasks. All caught up!</div>'; return; }
  el.innerHTML = overdue.map(t => {
    const d = parseAUDate(t.dueDate);
    const daysLate = Math.floor((today - d) / 86400000);
    return `<div class="kanban-summary-item">
      <div>${t.title} <span style="color:#999;font-size:0.68rem;">(${t.assignedTo})</span></div>
      <div class="kanban-summary-overdue">${daysLate} day${daysLate===1?'':'s'} overdue</div>
    </div>`;
  }).join('');
}

// ════════════════════════════════════════════════════════════════
//  PROJECTS
//  Projects cols: 0=projectId, 1=clientId, 2=name, 3=desc,
//                 4=plannedStart, 5=plannedEnd, 6=status
//  Phases cols:   0=phaseId, 1=projectId, 2=clientId, 3=name,
//                 4=desc, 5=status, 6=plannedStart, 7=plannedEnd,
//                 8=actualEnd, 9=notes
// ════════════════════════════════════════════════════════════════
async function loadProjectTracker(clientId, isStaff) {
  const container = document.getElementById('projectsContent');
  if (!container) return;
  container.innerHTML = '<div class="empty-state" style="padding:3rem;">Loading projects...</div>';
  const filterId = isStaff ? null : clientId;
  try {
    const [projects, phases] = await Promise.all([
      fetchAllProjects(filterId), fetchAllPhases(filterId)
    ]);
    if (!projects.length) {
      container.innerHTML = `<div class="empty-state" style="padding:3rem;">No projects yet.</div>
        ${isStaff ? `<div style="text-align:center;padding-bottom:2rem;"><button class="btn btn-sm" onclick="openAddProjectModal()">+ NEW PROJECT</button></div>` : ''}`;
      return;
    }
    container.innerHTML = '';
    if (isStaff) {
      const btnWrap = document.createElement('div');
      btnWrap.style.padding = '1rem 1rem 0';
      btnWrap.innerHTML = `<button class="btn btn-sm" onclick="openAddProjectModal()">+ NEW PROJECT</button>`;
      container.appendChild(btnWrap);
    }
    for (const proj of projects) {
      const projPhases = phases.filter(p => p.projectId === proj.projectId);
      const block = buildProjectBlock(proj, projPhases, isStaff);
      container.appendChild(block);
    }
  } catch(e) {
    container.innerHTML = '<div class="empty-state" style="padding:3rem;">Error loading projects.</div>';
  }
}

async function fetchAllProjects(clientId) {
  try {
    const res  = await fetch(`${API_URL}&gid=${PROJECTS_GID}&t=${Date.now()}`);
    const text = await res.text();
    const json = JSON.parse(text.substring(47).slice(0,-2));
    return (json.table.rows||[]).map(row => ({
      projectId:   (row.c[0]?.v||'').toString().trim(),
      clientId:    (row.c[1]?.v||'').toString().trim(),
      name:        (row.c[2]?.v||'').toString(),
      description: (row.c[3]?.v||'').toString(),
      plannedStart:(row.c[4]?.f||row.c[4]?.v||'').toString(),
      plannedEnd:  (row.c[5]?.f||row.c[5]?.v||'').toString(),
      status:      (row.c[6]?.v||'Scheduled').toString().trim()
    })).filter(p => !clientId || p.clientId === clientId);
  } catch(e) { return []; }
}

async function fetchAllPhases(clientId) {
  try {
    const res  = await fetch(`${API_URL}&gid=${PHASES_GID}&t=${Date.now()}`);
    const text = await res.text();
    const json = JSON.parse(text.substring(47).slice(0,-2));
    return (json.table.rows||[]).map(row => ({
      phaseId:     (row.c[0]?.v||'').toString(),
      projectId:   (row.c[1]?.v||'').toString().trim(),
      clientId:    (row.c[2]?.v||'').toString().trim(),
      name:        (row.c[3]?.v||'').toString(),
      description: (row.c[4]?.v||'').toString(),
      status:      (row.c[5]?.v||'Scheduled').toString().trim(),
      plannedStart:(row.c[6]?.f||row.c[6]?.v||'').toString(),
      plannedEnd:  (row.c[7]?.f||row.c[7]?.v||'').toString(),
      actualEnd:   (row.c[8]?.f||row.c[8]?.v||'').toString(),
      notes:       (row.c[9]?.v||'').toString()
    })).filter(p => !clientId || p.clientId === clientId);
  } catch(e) { return []; }
}

function buildProjectBlock(proj, phases, isStaff) {
  const sColor = PROJECT_STATUS_COLORS[proj.status] || '#888';
  const wrap   = document.createElement('div');
  wrap.className = 'project-block';
  wrap.innerHTML = `
    <div class="project-block-header" onclick="toggleProjectBody('pbody-${proj.projectId}')">
      <div style="flex:1;min-width:0;">
        <div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;margin-bottom:0.3rem;">PROJECT</div>
        <div style="color:#1A1A1A;font-size:1rem;letter-spacing:0.08em;">${proj.name}</div>
        ${proj.clientId && isStaff ? `<div style="color:#D4A574;font-size:0.7rem;margin-top:0.2rem;">CLIENT: ${proj.clientId}</div>` : ''}
        ${proj.description ? `<div style="color:#6b6b6b;font-size:0.8rem;margin-top:0.4rem;line-height:1.6;">${proj.description}</div>` : ''}
        ${(proj.plannedStart||proj.plannedEnd) ? `
          <div style="display:flex;gap:1.5rem;margin-top:0.6rem;">
            ${proj.plannedStart ? `<div><div style="color:#999;font-size:0.6rem;letter-spacing:0.12em;">START</div>
              <div style="color:#1A1A1A;font-size:0.78rem;">${proj.plannedStart}</div></div>` : ''}
            ${proj.plannedEnd   ? `<div><div style="color:#999;font-size:0.6rem;letter-spacing:0.12em;">END</div>
              <div style="color:#1A1A1A;font-size:0.78rem;">${proj.plannedEnd}</div></div>` : ''}
          </div>` : ''}
      </div>
      <div class="project-status-badge" style="color:${sColor};border-color:${sColor};">
        ${proj.status.toUpperCase()}
      </div>
    </div>
    <div class="project-body" id="pbody-${proj.projectId}">
      <div style="color:#D4A574;font-size:0.65rem;letter-spacing:0.22em;margin-bottom:0.6rem;">TIMELINE</div>
      ${buildGantt(phases, isStaff)}
      ${isStaff ? `<button onclick="openAddPhaseModal('${proj.projectId}','${proj.clientId}')" style="background:transparent;border:1px solid #DDD5C7;color:#8a8a8a;padding:0.35rem 0.8rem;font-family:Georgia,serif;font-size:0.7rem;cursor:pointer;margin-top:0.8rem;">+ ADD PHASE</button>` : ''}
      ${buildReport(phases)}
    </div>`;
  return wrap;
}

function toggleProjectBody(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = el.style.display === 'block' ? 'none' : 'block';
}

function buildGantt(phases, isStaff) {
  if (!phases.length) return '<div style="color:#999;font-size:0.8rem;padding:0.5rem 0;font-style:italic;">No phases yet.</div>';
  const parsed = phases.map(p => ({
    ...p,
    startDate: parseAUDate(p.plannedStart),
    endDate:   parseAUDate(p.plannedEnd),
    actualEndDate: parseAUDate(p.actualEnd)
  })).filter(p => p.startDate && p.endDate);
  if (!parsed.length) return buildPhaseListOnly(phases, isStaff);
  const allDates = parsed.flatMap(p => [p.startDate, p.endDate]);
  let minDate = new Date(Math.min(...allDates.map(d=>d.getTime())));
  let maxDate = new Date(Math.max(...allDates.map(d=>d.getTime())));
  minDate.setDate(minDate.getDate() - 7);
  maxDate.setDate(maxDate.getDate() + 14);
  const totalDays = Math.max((maxDate-minDate)/86400000, 1);
  const today     = new Date();
  const todayPct  = Math.min(100, Math.max(0, ((today-minDate)/86400000/totalDays)*100));
  const monthNames= ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  let html = `<div class="gantt-wrapper"><div class="gantt-chart" style="position:relative;padding-bottom:0.5rem;">
    <div class="gantt-today-line" style="left:${todayPct.toFixed(1)}%;" title="Today"></div>`;
  parsed.forEach(p => {
    const cfg = PHASE_STATUS_CONFIG[p.status] || PHASE_STATUS_CONFIG['Scheduled'];
    const offsetDays   = (p.startDate - minDate) / 86400000;
    const durationDays = Math.max((p.endDate - p.startDate) / 86400000, 0.5);
    const leftPct  = (offsetDays / totalDays) * 100;
    const widthPct = Math.max((durationDays / totalDays) * 100, 1.5);
    let actualMarker = '';
    if (p.actualEndDate) {
      const ap  = ((p.actualEndDate - minDate) / 86400000 / totalDays) * 100;
      const col = p.actualEndDate <= p.endDate ? '#4CAF50' : '#C62828';
      actualMarker = `<div class="gantt-actual-line" style="left:${ap.toFixed(1)}%;background:${col};"></div>`;
    }
    html += `<div class="gantt-row">
      <div class="gantt-phase-name" title="${p.name}">${p.name}</div>
      <div class="gantt-bar-track">
        <div class="gantt-bar" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;
             background:${cfg.bar};color:${cfg.text};"
             title="${p.name}: ${p.plannedStart} → ${p.plannedEnd}">
        </div>
        ${actualMarker}
      </div>
    </div>
    <div style="padding:0 0 0.6rem;">
      <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
        <span style="background:${cfg.bar};color:${cfg.text};padding:0.2rem 0.55rem;font-size:0.65rem;letter-spacing:0.1em;font-family:Georgia,serif;font-weight:bold;">${p.status}</span>
        <span style="color:#8a8a8a;font-size:0.72rem;">${p.plannedStart} → ${p.plannedEnd}</span>
        ${p.notes?`<span style="color:#999;font-size:0.7rem;font-style:italic;">${p.notes}</span>`:''}
      </div>
      ${isStaff ? `
      <div style="margin-top:0.4rem;display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">
        <select class="phase-status-select"
          onchange="updatePhaseStatus('${p.phaseId}',this.value,'${p.clientId}')">
          <option value="Scheduled"  ${p.status==='Scheduled'  ?'selected':''}>Scheduled</option>
          <option value="In Progress"${p.status==='In Progress'?'selected':''}>In Progress</option>
          <option value="Waiting"    ${p.status==='Waiting'    ?'selected':''}>Waiting</option>
          <option value="Completed"  ${p.status==='Completed'  ?'selected':''}>Completed</option>
          <option value="Cancelled"  ${p.status==='Cancelled'  ?'selected':''}>Cancelled</option>
        </select>
      </div>` : ''}
    </div>`;
  });
  html += '</div></div>';
  return html;
}
function buildPhaseListOnly(phases, isStaff) {
  if (!phases.length) return '<div style="color:#999;font-size:0.8rem;font-style:italic;">No phases yet.</div>';
  return phases.map(p => {
    const cfg = PHASE_STATUS_CONFIG[p.status] || PHASE_STATUS_CONFIG['Scheduled'];
    return `
    <div style="padding:0.5rem 0;border-bottom:1px solid #EDE9E1;">
      <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.3rem;">
        <span style="background:${cfg.bar};color:${cfg.text};padding:0.2rem 0.55rem;font-size:0.65rem;letter-spacing:0.1em;font-family:Georgia,serif;font-weight:bold;">${p.status}</span>
        <span style="color:#1A1A1A;font-size:0.82rem;">${p.name}</span>
      </div>
      ${isStaff ? `
      <select class="phase-status-select"
        onchange="updatePhaseStatus('${p.phaseId}',this.value,'${p.clientId}')">
        <option value="Scheduled"  ${p.status==='Scheduled'  ?'selected':''}>Scheduled</option>
        <option value="In Progress"${p.status==='In Progress'?'selected':''}>In Progress</option>
        <option value="Waiting"    ${p.status==='Waiting'    ?'selected':''}>Waiting</option>
        <option value="Completed"  ${p.status==='Completed'  ?'selected':''}>Completed</option>
        <option value="Cancelled"  ${p.status==='Cancelled'  ?'selected':''}>Cancelled</option>
      </select>` : ''}
    </div>`;
  }).join('');
}

function buildReport(phases) {
  if (!phases.length) return '';
  const norm = s => (s || '').toString().trim();
  const done  = phases.filter(p => norm(p.status) === 'Completed').length;
  const total = phases.length;
  const pct   = total ? Math.round((done/total)*100) : 0;
  const today = new Date();

  const overdue = phases.filter(p => {
    const st = norm(p.status);
    if (st === 'Completed' || st === 'Cancelled') return false;
    const end = parseAUDate(p.plannedEnd);
    return end && end < today;
  });

  const variances = phases
    .filter(p => p.actualEnd && p.plannedEnd)
    .map(p => {
      const planned = parseAUDate(p.plannedEnd);
      const actual  = parseAUDate(p.actualEnd);
      if (!planned || !actual) return null;
      const diffDays = Math.round((actual - planned) / 86400000);
      return { name: p.name, diffDays };
    })
    .filter(Boolean);

  const early   = variances.filter(v => v.diffDays < 0).length;
  const onTime  = variances.filter(v => v.diffDays === 0).length;
  const late    = variances.filter(v => v.diffDays > 0).length;

  const overdueHtml = overdue.length ? `
    <div style="margin-top:0.8rem;background:#FCE8E8;border:1px solid #E8A8A8;padding:0.7rem 0.9rem;">
      <div style="color:#C62828;font-size:0.68rem;letter-spacing:0.15em;margin-bottom:0.4rem;">OVERDUE (${overdue.length})</div>
      ${overdue.map(p => {
        const end = parseAUDate(p.plannedEnd);
        const daysLate = end ? Math.floor((today - end) / 86400000) : 0;
        return `<div style="color:#C62828;font-size:0.78rem;padding:0.15rem 0;">${p.name} — ${daysLate} day${daysLate===1?'':'s'} overdue</div>`;
      }).join('')}
    </div>` : '';

  const varianceHtml = variances.length ? `
    <div style="display:flex;gap:1.2rem;margin-top:0.8rem;flex-wrap:wrap;">
      <div style="color:#2E7D32;font-size:0.75rem;">${early} early</div>
      <div style="color:#2E7D32;font-size:0.75rem;">${onTime} on time</div>
      <div style="color:#C62828;font-size:0.75rem;">${late} late</div>
    </div>` : '';

  return `<div style="margin-top:1.2rem;border-top:1px solid #E3DED4;padding-top:1.2rem;">
    <div style="color:#D4A574;font-size:0.65rem;letter-spacing:0.22em;margin-bottom:0.6rem;">PROGRESS</div>
    <div style="color:#8a8a8a;font-size:0.78rem;margin-bottom:0.4rem;">${done}/${total} phases complete</div>
    <div style="background:#E3DED4;border-radius:4px;height:6px;">
      <div style="background:#D4A574;height:6px;border-radius:4px;width:${pct}%;"></div>
    </div>
    ${varianceHtml}
    ${overdueHtml}
  </div>`;
}
async function updatePhaseStatus(phaseId, newStatus, clientId) {
  const updates = { Status: newStatus, UpdatedDate: formatDateTimeStamp() };
  if (newStatus === 'Completed') updates['ActualEnd'] = formatDateOnly(new Date());
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ action:'updateRow', sheet:'Project Phases',
        idField:'PhaseID', id:phaseId, updates })
    });
    setTimeout(() => loadProjectTracker(sessionStorage.getItem('clientId')), 900);
  } catch(e) { alert('Error updating status. Please try again.'); }
}

function openAddProjectModal() {
  document.getElementById('palModalBody').innerHTML = `
    <div class="modal-title">NEW PROJECT</div>
    <label class="modal-field-label">CLIENT ID</label>
    <select id="mProjClient" style="width:100%;background:#1A1A1A;border:1px solid #444;color:#fff;padding:0.7rem;font-family:Georgia,serif;font-size:0.85rem;margin-bottom:0.5rem;">
      <option value="">Select client...</option>
      ${Object.entries(CLIENT_NAMES).map(([id,name])=>`<option value="${id}">${id} - ${name}</option>`).join('')}
    </select>
    <label class="modal-field-label">PROJECT NAME</label>
    <input id="mProjName" type="text" placeholder="e.g. Website Redesign" style="margin-bottom:0">
    <label class="modal-field-label">DESCRIPTION</label>
    <textarea id="mProjDesc" style="height:70px;"></textarea>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.8rem;">
      <div><label class="modal-field-label">PLANNED START</label><input id="mProjStart" type="text" placeholder="DD/MM/YYYY" style="margin-bottom:0"></div>
      <div><label class="modal-field-label">PLANNED END</label><input id="mProjEnd" type="text" placeholder="DD/MM/YYYY" style="margin-bottom:0"></div>
    </div>
    <button class="btn" style="margin-top:1.2rem;" onclick="submitNewProject()">CREATE PROJECT</button>
    <div class="error" id="mProjError"></div>
    <div class="success-msg" id="mProjSuccess"></div>`;
  document.getElementById('palProjectModal').style.display = 'flex';
}
function openAddPhaseModal(projectId, clientId) {
  document.getElementById('palModalBody').innerHTML = `
    <div class="modal-title">ADD PHASE</div>
    <input type="hidden" id="mPhaseProjectId" value="${projectId}">
    <input type="hidden" id="mPhaseClientId" value="${clientId}">
    <label class="modal-field-label">PHASE NAME</label>
    <input id="mPhaseName" type="text" placeholder="e.g. Discovery & Planning" style="margin-bottom:0">
    <label class="modal-field-label">DESCRIPTION</label>
    <textarea id="mPhaseDesc" style="height:60px;"></textarea>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.8rem;">
      <div><label class="modal-field-label">PLANNED START</label><input id="mPhaseStart" type="text" placeholder="DD/MM/YYYY" style="margin-bottom:0"></div>
      <div><label class="modal-field-label">PLANNED END</label><input id="mPhaseEnd" type="text" placeholder="DD/MM/YYYY" style="margin-bottom:0"></div>
    </div>
    <label class="modal-field-label">NOTES</label>
    <input id="mPhaseNotes" type="text" placeholder="Optional notes..." style="margin-bottom:0">
    <button class="btn" style="margin-top:1.2rem;" onclick="submitNewPhase()">ADD PHASE</button>
    <div class="error" id="mPhaseError"></div>
    <div class="success-msg" id="mPhaseSuccess"></div>`;
  document.getElementById('palProjectModal').style.display = 'flex';
}
function closePalModal() {
  document.getElementById('palProjectModal').style.display = 'none';
  document.getElementById('palModalBody').innerHTML = '';
}
async function submitNewProject() {
  const clientId  = document.getElementById('mProjClient').value.trim();
  const name      = document.getElementById('mProjName').value.trim();
  const desc      = document.getElementById('mProjDesc').value.trim();
  const start     = document.getElementById('mProjStart').value.trim();
  const end       = document.getElementById('mProjEnd').value.trim();
  const errEl     = document.getElementById('mProjError');
  const successEl = document.getElementById('mProjSuccess');
  errEl.textContent = ''; successEl.textContent = '';
  if (!clientId) { errEl.textContent = 'Please select a client.'; return; }
  if (!name)     { errEl.textContent = 'Please enter a project name.'; return; }
  const projectId = 'PROJ' + Date.now();
  try {
    await fetch(SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sheet: 'Projects', row: [projectId, clientId, name, desc, start, end, 'Scheduled', formatDateTimeStamp()] }) });
    successEl.textContent = 'Project created!';
    setTimeout(() => { closePalModal(); loadProjectTracker(sessionStorage.getItem('clientId'), true); }, 1000);
  } catch(e) { errEl.textContent = 'Error. Please try again.'; }
}
async function submitNewPhase() {
  const projectId  = document.getElementById('mPhaseProjectId').value;
  const clientId   = document.getElementById('mPhaseClientId').value;
  const name       = document.getElementById('mPhaseName').value.trim();
  const desc       = document.getElementById('mPhaseDesc').value.trim();
  const start      = document.getElementById('mPhaseStart').value.trim();
  const end        = document.getElementById('mPhaseEnd').value.trim();
  const notes      = document.getElementById('mPhaseNotes').value.trim();
  const errEl      = document.getElementById('mPhaseError');
  const successEl  = document.getElementById('mPhaseSuccess');
  errEl.textContent = ''; successEl.textContent = '';
  if (!name) { errEl.textContent = 'Please enter a phase name.'; return; }
  const phaseId = 'PH' + Date.now();
  try {
    await fetch(SCRIPT_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sheet: 'Project Phases', row: [phaseId, projectId, clientId, name, desc, 'Scheduled', start, end, '', notes, formatDateTimeStamp(), sessionStorage.getItem('clientId')] }) });
    successEl.textContent = 'Phase added!';
    setTimeout(() => { closePalModal(); loadProjectTracker(sessionStorage.getItem('clientId'), true); }, 1000);
  } catch(e) { errEl.textContent = 'Error. Please try again.'; }
}
  // ════════════════════════════════════════════════════════════════
//  STAFF FUNCTIONS
// ════════════════════════════════════════════════════════════════

// ── STAFF KPIs ────────────────────────────────────────────────────
async function loadStaffKPIs() {
  try {
    const res  = await fetch(`${SCRIPT_URL}?action=getKPIs&t=${Date.now()}`);
    const json = await res.json();
    document.getElementById('kpiAppointments').textContent = json.newAppointments ?? '—';
    document.getElementById('kpiMessages').textContent     = json.clientMessages   ?? '—';
    document.getElementById('kpiRequests').textContent     = json.newRequests      ?? '—';
        document.getElementById('kpiHours').textContent        = json.totalHours != null
      ? decimalToHHMM(json.totalHours) : '—';
        document.getElementById('kpiActiveClients').textContent = json.activeClients ?? '—';
    document.getElementById('kpiProjects').textContent = json.projectsInProgress ?? '—';
  } catch(e) {
    ['kpiAppointments','kpiMessages','kpiRequests','kpiHours','kpiActiveClients','kpiProjects']
      .forEach(id => document.getElementById(id).textContent = '—');
  }
}

// ── NOTIFICATIONS ─────────────────────────────────────────────────
function toggleNotifClientSelect() {
  const val = document.getElementById('notifTarget').value;
  document.getElementById('notifSpecificWrap').classList.toggle('hidden', val !== 'specific');
}
async function sendPushNotification() {
  const target    = document.getElementById('notifTarget').value;
  const title     = document.getElementById('notifTitle').value.trim();
  const message   = document.getElementById('notifMessage').value.trim();
  const successEl = document.getElementById('notifSuccess');
  const errorEl   = document.getElementById('notifError');
  if (!title || !message) { errorEl.textContent='Title and message required.'; return; }
  errorEl.textContent=''; successEl.textContent='Sending...';
  try {
    const body = { action:'sendNotification', appId:ONESIGNAL_APP_ID, title, message, target };
    if (target === 'specific') body.clientId = document.getElementById('notifSpecificClient').value;
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
    successEl.textContent = target==='all' ? 'Sent to all clients!' : 'Notification sent!';
    document.getElementById('notifTitle').value   = '';
    document.getElementById('notifMessage').value = '';
    setTimeout(()=>successEl.textContent='',4000);
  } catch(e) { errorEl.textContent='Error sending.'; successEl.textContent=''; }
}

// ── CLIENT LIST ───────────────────────────────────────────────────
async function loadClientList() {
  const el = document.getElementById('clientListContainer');
  el.innerHTML = '<div class="empty-state">Loading clients...</div>';
  try {
        const rows = await fetchSheet('Clients');
    let clients = rows.filter(r => !STAFF_IDS.includes(r.c[0]?.v?.toString()));
    if (STAFF_PERMS.allowedClients !== 'ALL') {
      const allowedList = STAFF_PERMS.allowedClients.split(',').map(s => s.trim());
      clients = clients.filter(r => allowedList.includes(r.c[0]?.v?.toString()));
    }
    if (!clients.length) { el.innerHTML='<div class="empty-state">No clients found.</div>'; return; }
    el.innerHTML = '';
    clients.forEach(row => {
      const id    = row.c[0]?.v?.toString()||'';
      const name  = row.c[1]?.v||'';
      const email = row.c[2]?.v||'';
      const photo = row.c[11]?.v||'';
      const btn   = document.createElement('button');
      btn.className = 'client-list-btn';
      btn.onclick   = () => showClientDetail(id, name, photo);
      btn.innerHTML = `
        <div class="client-list-avatar">
          ${photo
            ? `<img src="https://drive.google.com/thumbnail?id=${photo}&sz=w80" alt="${name}">`
            : `<span>${name.charAt(0).toUpperCase()}</span>`}
        </div>
        <div class="client-list-info">
          <div class="client-list-name">${name}</div>
          <div class="client-list-email">${email}</div>
        </div>
        <div class="client-list-arrow">›</div>`;
      el.appendChild(btn);
    });
  } catch(e) { el.innerHTML='<div class="empty-state">Error loading clients.</div>'; }
}
function showClientList() {
  currentDetailClientId = '';
  document.getElementById('clientListView').style.display   = 'block';
  document.getElementById('clientDetailView').classList.add('hidden');
}
function showClientDetail(clientId, clientName, photo) {
  currentDetailClientId = clientId;
  document.getElementById('clientListView').style.display = 'none';
  document.getElementById('clientDetailView').classList.remove('hidden');
  document.getElementById('detailClientName').textContent = clientName;
  document.getElementById('detailClientId').textContent   = clientId;
  document.querySelectorAll('.staff-sub-tab').forEach(b => b.classList.remove('active'));
  document.querySelector('.staff-sub-tab').classList.add('active');
  ['detailMessages','detailMedia','detailTasks','detailRequests','detailSchedule']
    .forEach(id => document.getElementById(id).style.display = 'none');
  document.getElementById('detailMessages').style.display = 'flex';
  loadDetailMessages(clientId);
}

// ── STAFF: MESSAGES ───────────────────────────────────────────────
async function loadDetailMessages(clientId) {
  const el = document.getElementById('detailMsgList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows = await fetchSheet('Messages');
    const msgs = rows.filter(r => r.c[0]?.v === clientId);
    if (!msgs.length) { el.innerHTML='<div class="empty-state">No messages yet.</div>'; return; }
    el.innerHTML = '';
    msgs.forEach(row => {
      const from = row.c[1]?.v||'';
      const text = row.c[2]?.v||'';
      const date = row.c[3]?.v||'';
      const isClient = from !== 'PAL' && from !== 'Staff';
      const div = document.createElement('div');
      div.className = 'msg-bubble '+(isClient?'msg-client':'msg-pal');
      div.innerHTML = `<div class="msg-sender">${from}</div>
        <div class="msg-text">${linkify(text)}</div>
        <div class="msg-time">${date}</div>`;
      el.appendChild(div);
    });
    el.scrollTop = el.scrollHeight;
  } catch(e) { el.innerHTML='<div class="empty-state">Error loading messages.</div>'; }
}
async function sendStaffMessage() {
  const clientId = currentDetailClientId;
  if (!clientId) return;
  const input = document.getElementById('staffMsgInput');
  const text  = input.value.trim();
  if (!text) return;
  input.value = '';
  const ts  = formatDateTimeStamp();
  const el  = document.getElementById('detailMsgList');
  const div = document.createElement('div');
  div.className = 'msg-bubble msg-pal';
  div.innerHTML = `<div class="msg-sender">PAL</div>
    <div class="msg-text">${linkify(text)}</div>
    <div class="msg-time">${ts}</div>`;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Messages', row:[clientId,'PAL',text,ts] })
    });
  } catch(e) {}
}
  // ── STAFF: MEDIA ──────────────────────────────────────────────────
async function loadDetailMedia(clientId) {
  const el = document.getElementById('detailMediaGrid');
  el.innerHTML = '<div class="empty-state" style="grid-column:span 2;">Loading...</div>';
  try {
    const rows  = await fetchSheet('Media');
    const items = rows.filter(r => r.c[1]?.v === clientId);
    if (!items.length) {
      el.innerHTML='<div class="empty-state" style="grid-column:span 2;">No media yet.</div>'; return;
    }
    el.innerHTML = '';
    items.forEach(row => {
      const fileId  = row.c[0]?.v||'';
      const caption = row.c[2]?.v||'';
      const upBy    = row.c[3]?.v||'';
      const date    = formatDate(row.c[4]?.v||'');
      const card    = document.createElement('div');
      card.className = 'media-card';
      card.innerHTML = `
        <a href="https://drive.google.com/file/d/${fileId}/view" target="_blank">
          <img src="https://drive.google.com/thumbnail?id=${fileId}&sz=w400"
               alt="${caption}" loading="lazy" onerror="this.style.display='none'">
        </a>
        ${caption?`<div class="media-caption">${caption}</div>`:''}
        <div class="media-date">${upBy?upBy+' · ':''}${date}</div>`;
      el.appendChild(card);
    });
  } catch(e) {
    el.innerHTML='<div class="empty-state" style="grid-column:span 2;">Error loading media.</div>';
  }
}
async function handleStaffMediaUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const clientId  = currentDetailClientId;
  const caption   = document.getElementById('staffUploadCaption').value.trim();
  const successEl = document.getElementById('staffMediaSuccess');
  const errorEl   = document.getElementById('staffMediaError');
  successEl.textContent='Uploading...'; errorEl.textContent='';
  const reader = new FileReader();
  reader.onload = async function(e) {
    const base64 = e.target.result.split(',')[1];
    try {
      const category = document.getElementById('staffUploadCategory')?.value || '';
const res  = await postToScript({ action:'uploadPhoto', clientId,
      fileName:file.name, mimeType:file.type, fileData:base64,
      target:'clientMedia', caption, category, uploadedBy:'PAL' });
      const json = await res.json();
      if (json.success) {
        successEl.textContent='Uploaded!';
        document.getElementById('staffUploadCaption').value='';
        setTimeout(()=>{ successEl.textContent=''; loadDetailMedia(clientId); },2000);
      } else { errorEl.textContent='Upload failed.'; successEl.textContent=''; }
    } catch(e) { errorEl.textContent='Connection error.'; successEl.textContent=''; }
  };
  reader.readAsDataURL(file);
  event.target.value='';
}

// ── STAFF: TASKS ──────────────────────────────────────────────────
async function loadDetailTasks(clientId) {
  const el = document.getElementById('detailTasksList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const res  = await fetch(`${API_URL}&gid=${TASKS_GID}&t=${Date.now()}`);
    const text = await res.text();
    const json = JSON.parse(text.substring(47).slice(0,-2));
    const tasks = (json.table.rows||[]).filter(r => r.c[1]?.v?.toString().trim() === clientId);
    if (!tasks.length) { el.innerHTML='<div class="empty-state">No tasks yet.</div>'; return; }
    el.innerHTML = tasks.map(row => {
      const title  = row.c[2]?.v?.toString()||'';
      const status = row.c[4]?.v?.toString()||'To Do';
      const due    = row.c[6]?.f||row.c[6]?.v?.toString()||'';
      const assign = row.c[10]?.v?.toString()||'';
      return `<div class="task-item">
        <div class="task-header">
          <span class="task-status ${getTaskStatusClass(status)}">${status}</span>
          ${assign?`<span class="task-assign">${assign}</span>`:''}
          ${due?`<span class="task-due">📅 ${due}</span>`:''}
        </div>
        <div class="task-title">${title}</div>
      </div>`;
    }).join('');
  } catch(e) { el.innerHTML='<div class="empty-state">Error loading tasks.</div>'; }
}
async function createTaskForDetailClient() {
  const clientId = currentDetailClientId;
  const title    = document.getElementById('newTaskTitle').value.trim();
  const desc     = document.getElementById('newTaskDesc').value.trim();
  const due      = document.getElementById('newTaskDue').value.trim();
  const assigned = document.getElementById('newTaskAssigned').value;
  const successEl= document.getElementById('newTaskSuccess');
  if (!title) { successEl.textContent='Title is required.'; return; }
  successEl.textContent='Creating...';
  const taskId = 'T'+Date.now();
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Task',
        row:[taskId, clientId, title, desc, 'To Do', '', due, 'PAL',
             formatDateTimeStamp(), '', assigned, ''] })
    });
    successEl.textContent='Task created!';
    document.getElementById('newTaskTitle').value='';
    document.getElementById('newTaskDesc').value='';
    document.getElementById('newTaskDue').value='';
    setTimeout(()=>{ successEl.textContent=''; loadDetailTasks(clientId); },2000);
  } catch(e) { successEl.textContent='Error creating task.'; }
}

// ── STAFF: REQUESTS ───────────────────────────────────────────────
async function loadDetailRequests(clientId){const el=document.getElementById('detailRequestsList');el.innerHTML='<div class="empty-state">Loading...</div>';try{const rows=await fetchSheet('Requests');const items=rows.filter(r=>r.c[1]?.v===clientId);if(!items.length){el.innerHTML='<div class="empty-state">No requests yet.</div>';return;}el.innerHTML=items.slice().reverse().map(r=>renderRequestItem(r,false)).join('');}catch(e){el.innerHTML='<div class="empty-state">Error loading requests.</div>';}} async function loadDetailRequestsOld(clientId) {
  const el = document.getElementById('detailRequestsList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows  = await fetchSheet('Requests');
    const items = rows.filter(r => r.c[1]?.v === clientId);
    if (!items.length) { el.innerHTML='<div class="empty-state">No requests yet.</div>'; return; }
    el.innerHTML = items.slice().reverse().map(row => {
      const text     = row.c[2]?.v||'';
      const priority = row.c[3]?.v||'Medium';
      const date     = row.c[4]?.v||'';
      const status   = row.c[5]?.v||'New';
      const cls = status==='New'?'task-status-todo':status==='In Progress'?'task-status-ongoing':'task-status-done';
      return `<div class="request-history-item">
        <div class="request-history-top">
          <span class="task-status ${cls}">${status}</span>
          <span class="request-priority">${priority}</span>
          <span class="request-date">${date}</span>
        </div>
        <div class="request-desc">${text}</div>
      </div>`;
    }).join('');
  } catch(e) { el.innerHTML='<div class="empty-state">Error loading requests.</div>'; }
}

// ── STAFF: SCHEDULE ───────────────────────────────────────────────
async function loadDetailSchedule(clientId) {
  const el = document.getElementById('detailScheduleList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const res  = await fetch(`${SCRIPT_URL}?action=getSchedule&clientId=${encodeURIComponent(clientId)}&t=${Date.now()}`);
    const json = await res.json();
    const appts = json.data || [];
    if (!appts.length) { el.innerHTML='<div class="empty-state">No appointments yet.</div>'; return; }
    el.innerHTML = appts.map(a => `
      <div class="schedule-card">
        <div class="schedule-date">📅 ${a.Date||''}${a.Time?' — '+a.Time:''}</div>
        <div class="schedule-type">${a.Type||''}</div>
        ${a.Location?`<div class="schedule-loc">📍 ${a.Location}</div>`:''}
        ${a.Notes?`<div class="schedule-notes">${a.Notes}</div>`:''}
      </div>`).join('');
  } catch(e) { el.innerHTML='<div class="empty-state">Error loading schedule.</div>'; }
}
async function saveAppointmentForDetail() {
  const clientId   = currentDetailClientId;
  const date       = document.getElementById('apptDate').value.trim();
  const time       = document.getElementById('apptTime').value.trim();
  const type       = document.getElementById('apptType').value;
  const location   = document.getElementById('apptLocation').value.trim();
  const notes      = document.getElementById('apptNotes').value.trim();
  const successEl  = document.getElementById('apptSuccess');
  const errorEl    = document.getElementById('apptError');
  if (!date) { errorEl.textContent='Date is required.'; return; }
  errorEl.textContent=''; successEl.textContent='Saving...';
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Schedule',
        row:[clientId, date, time, type, notes, location, 'Scheduled', '', 'APPT'+Date.now()] })
    });
    successEl.textContent='Appointment saved!';
    document.getElementById('apptDate').value='';
    document.getElementById('apptTime').value='';
    document.getElementById('apptLocation').value='';
    document.getElementById('apptNotes').value='';
    setTimeout(()=>{ successEl.textContent=''; loadDetailSchedule(clientId); },2000);
  } catch(e) { errorEl.textContent='Error saving.'; successEl.textContent=''; }
}

function saveActiveTimers() {
  localStorage.setItem('pal_active_timers', JSON.stringify(activeTimers));
}

function renderActivityFields() {
  const type = document.getElementById('activityType').value;
  const clientId = document.getElementById('dashActivityClient')?.value || '';
  const el = document.getElementById('activityFields');
  if (!type || !clientId) { el.innerHTML = ''; return; }
  const key = clientId + '_' + type;
  const running = activeTimers[key];
  const timerDisplay = `<div class="activity-timer" id="actTimer">${running ? 'Session running...' : ''}</div>`;
  const startDisplay = running ? 'display:none' : '';
  const stopDisplay  = running ? '' : 'display:none';

  const fieldsByType = {
    consultation: `
      <label class="modal-field-label">FORMAT</label>
      <select id="actFormat"><option value="Online">Online</option><option value="Presencial">Presencial</option></select>
      <label class="modal-field-label">LINK / LOCATION</label>
      <input type="text" id="actLocation" placeholder="Zoom link or address...">
      <label class="modal-field-label">NOTES</label>
      <textarea id="actNotes" style="height:60px;" placeholder="Optional notes..."></textarea>
      <div style="display:flex;gap:0.8rem;margin-top:0.6rem;">
        <button class="btn btn-green btn-half" id="actStartBtn" onclick="startTimedActivity('consultation')" style="${startDisplay}">START SESSION</button>
        <button class="btn btn-red btn-half" id="actStopBtn" onclick="stopTimedActivity('consultation')" style="${stopDisplay}">STOP &amp; SAVE</button>
      </div>${timerDisplay}`,
    meeting: `
      <label class="modal-field-label">LOCATION / LINK</label>
      <input type="text" id="actLocation" placeholder="Address or video link...">
      <label class="modal-field-label">NOTES</label>
      <textarea id="actNotes" style="height:60px;" placeholder="Optional notes..."></textarea>
      <div style="display:flex;gap:0.8rem;margin-top:0.6rem;">
        <button class="btn btn-green btn-half" id="actStartBtn" onclick="startTimedActivity('meeting')" style="${startDisplay}">START SESSION</button>
        <button class="btn btn-red btn-half" id="actStopBtn" onclick="stopTimedActivity('meeting')" style="${stopDisplay}">STOP &amp; SAVE</button>
      </div>${timerDisplay}`,
        homevisit: `
      <div id="homeVisitStatus"></div>
      <div id="homeVisitLocationDisplay" style="color:#999;font-size:0.75rem;margin-bottom:0.4rem;"></div>
      <label class="modal-field-label">NOTES</label>
      <textarea id="actNotes" style="height:60px;" placeholder="Optional notes..."></textarea>
      <div style="display:flex;gap:0.8rem;margin-top:0.6rem;">
        <button class="btn btn-green btn-half" id="checkInBtn" onclick="homeVisitCheckIn()">CHECK IN</button>
        <button class="btn btn-red btn-half" id="checkOutBtn" onclick="homeVisitCheckOut()">CHECK OUT</button>
      </div>${timerDisplay}`,
    execution: `
      <label class="modal-field-label">PROJECT NAME</label>
      <input type="text" id="actProject" placeholder="e.g. Soul Fitness Website">
      <label class="modal-field-label">NOTES</label>
      <textarea id="actNotes" style="height:60px;" placeholder="What are you working on today?"></textarea>
      <div style="display:flex;gap:0.8rem;margin-top:0.6rem;">
        <button class="btn btn-green btn-half" id="actStartBtn" onclick="startTimedActivity('execution')" style="${startDisplay}">START SESSION</button>
        <button class="btn btn-red btn-half" id="actStopBtn" onclick="stopTimedActivity('execution')" style="${stopDisplay}">STOP &amp; SAVE</button>
      </div>${timerDisplay}`,
    planning: `
      <label class="modal-field-label">PROJECT NAME</label>
      <input type="text" id="actProject" placeholder="e.g. Soul Fitness Website">
      <label class="modal-field-label">NOTES</label>
      <textarea id="actNotes" style="height:60px;" placeholder="What are you planning today?"></textarea>
      <div style="display:flex;gap:0.8rem;margin-top:0.6rem;">
        <button class="btn btn-green btn-half" id="actStartBtn" onclick="startTimedActivity('planning')" style="${startDisplay}">START SESSION</button>
        <button class="btn btn-red btn-half" id="actStopBtn" onclick="stopTimedActivity('planning')" style="${stopDisplay}">STOP &amp; SAVE</button>
      </div>${timerDisplay}`
  };
  el.innerHTML = fieldsByType[type] || '';
  if (type === 'homevisit') updateHomeVisitUI(clientId);
  if (running) startTimerDisplay(key);
}

function startTimedActivity(type) {
  const clientId = document.getElementById('dashActivityClient')?.value || '';
  if (!clientId) { alert('Please select a client first.'); return; }
  const key = clientId + '_' + type;
  activeTimers[key] = {
    startTime: new Date().toISOString(), type, clientId,
    project: document.getElementById('actProject')?.value || '',
    notes: document.getElementById('actNotes')?.value || '',
    location: document.getElementById('actLocation')?.value || '',
    format: document.getElementById('actFormat')?.value || ''
  };
  saveActiveTimers();
  const startBtn = document.getElementById('actStartBtn');
  const stopBtn  = document.getElementById('actStopBtn');
  if (startBtn) startBtn.style.display = 'none';
  if (stopBtn)  stopBtn.style.display  = 'inline-block';
  startTimerDisplay(key);
  loadActiveSessions();
}

async function stopTimedActivity(type) {
  const clientId = document.getElementById('dashActivityClient')?.value || '';
  if (!clientId) return;
  const key = clientId + '_' + type;
  const session = activeTimers[key];
  if (!session) return;
  const startTime = new Date(session.startTime);
  const endTime = new Date();
  const durationHours = parseFloat(((endTime - startTime) / 3600000).toFixed(2));
  const dateStr = formatDateOnly(endTime);
  const typeLabels = { consultation:'Initial Consultation', meeting:'In-Person Meeting', execution:'Project Execution', planning:'Planning' };
  const logId = 'L' + Date.now();
  let notesStr = session.notes || '';
  if (session.location) notesStr += (notesStr ? ' | ' : '') + 'Location: ' + session.location;
  if (session.format)   notesStr += (notesStr ? ' | ' : '') + 'Format: ' + session.format;
  const startTimeStr = startTime.toLocaleTimeString('en-AU', { hour:'2-digit', minute:'2-digit' });
  const endTimeStr   = endTime.toLocaleTimeString('en-AU', { hour:'2-digit', minute:'2-digit' });
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Time Log',
        row:[logId, clientId, dateStr, typeLabels[type] || type, durationHours, notesStr, session.project || '', startTimeStr, endTimeStr] })
    });
    if (timerIntervals[key]) { clearInterval(timerIntervals[key]); delete timerIntervals[key]; }
    delete activeTimers[key];
    saveActiveTimers();
    const timerEl = document.getElementById('actTimer');
    if (timerEl) timerEl.textContent = `Saved! Duration: ${durationHours}h`;
    const startBtn = document.getElementById('actStartBtn');
    const stopBtn  = document.getElementById('actStopBtn');
    if (startBtn) startBtn.style.display = 'inline-block';
    if (stopBtn)  stopBtn.style.display  = 'none';
    loadActiveSessions();
  } catch(e) {
    const timerEl = document.getElementById('actTimer');
    if (timerEl) timerEl.textContent = 'Error saving. Please try again.';
  }
}

async function homeVisitCheckIn() {
  const clientId = document.getElementById('dashActivityClient')?.value || '';
  if (!clientId) { alert('Please select a client first.'); return; }
  const key = clientId + '_homevisit';
  if (activeTimers[key]) { alert('Already checked in for this client.'); return; }
  const notes = document.getElementById('actNotes')?.value || '';
  const checkInBtn = document.getElementById('checkInBtn');
  if (checkInBtn) { checkInBtn.disabled = true; checkInBtn.textContent = 'Getting location...'; }
  const checkInLocation = await captureCurrentLocation();
  if (checkInBtn) { checkInBtn.disabled = false; checkInBtn.textContent = 'CHECK IN'; }
  activeTimers[key] = { startTime: new Date().toISOString(), type:'homevisit', clientId, notes, checkInLocation, checkedIn:true };
  saveActiveTimers();
  updateHomeVisitUI(clientId);
  startTimerDisplay(key);
  loadActiveSessions();
  const locEl = document.getElementById('homeVisitLocationDisplay');
  if (locEl) locEl.textContent = checkInLocation ? ('Checked in at: ' + checkInLocation) : '';
}

async function homeVisitCheckOut() {
  const clientId = document.getElementById('dashActivityClient')?.value || '';
  if (!clientId) return;
  const key = clientId + '_homevisit';
  const session = activeTimers[key];
  if (!session) { alert('No active check-in found for this client.'); return; }
  const checkOutBtn = document.getElementById('checkOutBtn');
  if (checkOutBtn) { checkOutBtn.disabled = true; checkOutBtn.textContent = 'Getting location...'; }
  const checkOutLocation = await captureCurrentLocation();
  if (checkOutBtn) { checkOutBtn.disabled = false; checkOutBtn.textContent = 'CHECK OUT'; }
  const startTime = new Date(session.startTime);
  const endTime = new Date();
  const durationHours = parseFloat(((endTime - startTime) / 3600000).toFixed(2));
  const notes = document.getElementById('actNotes')?.value || session.notes || '';
  const logId = 'L' + Date.now();
  const startTimeStr = startTime.toLocaleTimeString('en-AU', { hour:'2-digit', minute:'2-digit' });
  const endTimeStr   = endTime.toLocaleTimeString('en-AU', { hour:'2-digit', minute:'2-digit' });
  const locationInfo = 'Check-in: ' + (session.checkInLocation || 'n/a') + ' | Check-out: ' + (checkOutLocation || 'n/a');
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Time Log',
        row:[logId, clientId, formatDateOnly(endTime), 'Home Visit', durationHours, notes, '', startTimeStr, endTimeStr, locationInfo] })
    });
    if (timerIntervals[key]) { clearInterval(timerIntervals[key]); delete timerIntervals[key]; }
    delete activeTimers[key];
    saveActiveTimers();
    const timerEl = document.getElementById('actTimer');
    if (timerEl) timerEl.textContent = `Checked out! Duration: ${durationHours}h saved.`;
    updateHomeVisitUI(clientId);
    loadActiveSessions();
  } catch(e) {
    const timerEl = document.getElementById('actTimer');
    if (timerEl) timerEl.textContent = 'Error saving check-out. Please try again.';
  }
}

function updateHomeVisitUI(clientId) {
  const key = clientId + '_homevisit';
  const session = activeTimers[key];
  const statusEl = document.getElementById('homeVisitStatus');
  const checkInBtn = document.getElementById('checkInBtn');
  const checkOutBtn = document.getElementById('checkOutBtn');
  if (session && session.checkedIn) {
    const startTime = new Date(session.startTime);
    const t = startTime.toLocaleTimeString('en-AU', { hour:'2-digit', minute:'2-digit' });
    if (statusEl) statusEl.innerHTML = `<div style="background:#1a2e1a;border:1px solid #4CAF50;padding:0.7rem;color:#4caf50;font-size:0.78rem;margin-bottom:0.6rem;">Checked in at ${t}</div>`;
    if (checkInBtn)  { checkInBtn.disabled = true; checkInBtn.style.opacity = '0.4'; }
    if (checkOutBtn) { checkOutBtn.disabled = false; checkOutBtn.style.opacity = '1'; }
  } else {
    if (statusEl) statusEl.innerHTML = '';
    if (checkInBtn)  { checkInBtn.disabled = false; checkInBtn.style.opacity = '1'; }
    if (checkOutBtn) { checkOutBtn.disabled = true; checkOutBtn.style.opacity = '0.4'; }
  }
}

function startTimerDisplay(key) {
  if (timerIntervals[key]) clearInterval(timerIntervals[key]);
  timerIntervals[key] = setInterval(() => {
    const session = activeTimers[key];
    if (!session) { clearInterval(timerIntervals[key]); return; }
    const elapsed = new Date() - new Date(session.startTime);
    const h = Math.floor(elapsed / 3600000);
    const m = Math.floor((elapsed % 3600000) / 60000);
    const s = Math.floor((elapsed % 60000) / 1000);
    const timerEl = document.getElementById('actTimer');
    if (timerEl) timerEl.textContent = `Running: ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  }, 1000);
}

function loadActiveSessions() {
  const container = document.getElementById('activeSessionsList');
  if (!container) return;
  const entries = Object.entries(activeTimers);
  if (!entries.length) { container.innerHTML = '<div class="empty-state">No active sessions.</div>'; return; }
  const typeLabels = { consultation:'Initial Consultation', meeting:'In-Person Meeting', homevisit:'Home Visit', execution:'Project Execution', planning:'Planning' };
  container.innerHTML = entries.map(([key, session]) => {
    const startTime = new Date(session.startTime);
    const elapsed = new Date() - startTime;
    const h = Math.floor(elapsed / 3600000);
    const m = Math.floor((elapsed % 3600000) / 60000);
    return `
      <div class="activity-session-card">
        <div class="activity-session-type">${typeLabels[session.type] || session.type}</div>
        <div class="activity-session-client">${CLIENT_NAMES[session.clientId] || session.clientId}</div>
        ${session.project ? `<div class="activity-session-meta">Project: ${session.project}</div>` : ''}
        <div class="activity-session-meta">Started: ${startTime.toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'})}</div>
        <div class="activity-session-elapsed">${h}h ${m}m running</div>
      </div>`;
  }).join('');
}

async function loadClientDocuments(clientId) {
  const el = document.getElementById('clientDocumentsList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows = await fetchSheet('Documents');
    const docs = rows.filter(r => r.c[1]?.v === clientId);
    if (!docs.length) { el.innerHTML = '<div class="empty-state">No documents yet.</div>'; return; }
    el.innerHTML = docs.map(row => {
      const name   = row.c[2]?.v || 'Document';
      const link   = row.c[3]?.v || '#';
      const status = row.c[4]?.v || 'Sent';
      const signed = status === 'Signed';
      return `<div style="background:#1a1a1a;border:1px solid #2a2a2a;padding:1rem;margin-bottom:0.6rem;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="color:#fff;font-size:0.88rem;">${name}</div>
          <div style="color:${signed?'#4caf50':'#D4A574'};font-size:0.72rem;margin-top:0.2rem;">${signed?'Signed':'Pending signature'}</div>
        </div>
        ${signed ? '' : `<a href="${link}" target="_blank" style="background:#D4A574;color:#1A1A1A;padding:0.5rem 1rem;text-decoration:none;font-family:Georgia,serif;font-size:0.75rem;letter-spacing:0.1em;white-space:nowrap;">REVIEW &amp; SIGN</a>`}
      </div>`;
    }).join('');
  } catch(e) { el.innerHTML = '<div class="empty-state">Error loading documents.</div>'; }
}

async function loadDetailDocuments(clientId) {
  const el = document.getElementById('detailDocumentsList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows = await fetchSheet('Documents');
    const docs = rows.filter(r => r.c[1]?.v === clientId);
    if (!docs.length) { el.innerHTML = '<div class="empty-state">No documents yet.</div>'; return; }
    el.innerHTML = docs.map(row => {
      const docId  = row.c[0]?.v || '';
      const name   = row.c[2]?.v || 'Document';
      const status = row.c[4]?.v || 'Sent';
      return `<div style="background:#1a1a1a;border:1px solid #2a2a2a;padding:1rem;margin-bottom:0.6rem;">
        <div style="color:#fff;font-size:0.88rem;margin-bottom:0.4rem;">${name}</div>
        <select class="phase-status-select" onchange="updateDocumentStatus('${docId}',this.value,'${clientId}')">
          <option value="Sent"   ${status==='Sent'  ?'selected':''}>Sent</option>
          <option value="Signed" ${status==='Signed'?'selected':''}>Signed</option>
        </select>
      </div>`;
    }).join('');
  } catch(e) { el.innerHTML = '<div class="empty-state">Error loading documents.</div>'; }
}

async function sendDocumentForDetail() {
  const clientId  = currentDetailClientId;
  const name      = document.getElementById('docName').value.trim();
  const link      = document.getElementById('docLink').value.trim();
  const successEl = document.getElementById('docSuccess');
  const errorEl   = document.getElementById('docError');
  errorEl.textContent = ''; successEl.textContent = '';
  if (!name || !link) { errorEl.textContent = 'Please enter a name and a link.'; return; }
  const docId = 'D' + Date.now();
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Documents',
        row:[docId, clientId, name, link, 'Sent', formatDateTimeStamp(), ''] })
    });
    successEl.textContent = 'Document sent!';
    document.getElementById('docName').value = '';
    document.getElementById('docLink').value = '';
    setTimeout(() => { successEl.textContent=''; loadDetailDocuments(clientId); }, 2000);
  } catch(e) { errorEl.textContent = 'Error sending document.'; }
}

async function updateDocumentStatus(documentId, newStatus, clientId) {
  const updates = { Status: newStatus };
  if (newStatus === 'Signed') updates['Date Signed'] = formatDateOnly(new Date());
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ action:'updateRow', sheet:'Documents',
        idField:'DocumentID', id:documentId, updates })
    });
    setTimeout(() => loadDetailDocuments(clientId), 800);
  } catch(e) { alert('Error updating document status. Please try again.'); }
}

// Redefines showTab to also handle the new "documents" tab.
// This does not remove the original showTab above; it simply
// replaces it in memory once the page finishes loading.
function showTab(tab, btn) {
  Object.values(TAB_MAP).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('active');
    if (id === 'tabMessages') el.style.display = '';
  });
  const activeEl = document.getElementById(TAB_MAP[tab]);
  if (activeEl) {
    if (tab === 'messages') {
      activeEl.style.display = 'flex';
      activeEl.classList.add('active');
    } else {
      activeEl.classList.add('active');
    }
  }
  document.querySelectorAll('.nav-item-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  closeSidebar();
  const cid = sessionStorage.getItem('clientId');
  if (tab === 'messages')       loadMessages(cid);
  if (tab === 'media')          loadMedia(cid);
    if (tab === 'requests')       { loadRequestHistory(cid); initLocationAutocomplete(); }
  if (tab === 'actionplan')     loadActionPlan(cid);
  if (tab === 'projects')       loadProjectTracker(cid, false);
  if (tab === 'invoices')       loadInvoices(cid);
  if (tab === 'schedule')       { loadSchedule(cid); loadClientCalendar(cid); }
  if (tab === 'hours')          loadHours(cid);
  if (tab === 'documents')      loadClientDocuments(cid);
  if (tab === 'staffDashboard') { loadStaffKPIs(); loadActiveSessions(); loadStaffCalendar(); }
  if (tab === 'staffClients')   loadClientList();
  if (tab === 'staffProjects')  loadProjectTracker(cid, true);
  if (tab === 'staffProfile') {
    const photo = sessionStorage.getItem('profilePhoto');
    if (photo) setStaffAvatar('https://drive.google.com/thumbnail?id='+photo+'&sz=w200');
    const name = sessionStorage.getItem('clientName');
    if (name) document.getElementById('staffNameDisplay').textContent = name;
  }
}

// Redefines showSubTab to also handle the new "detailDocuments" sub-tab.
function showSubTab(id, btn) {
    ['detailMessages','detailMedia','detailTasks','detailRequests','detailSchedule','detailDocuments','detailPayments']
    .forEach(s => document.getElementById(s).style.display = 'none');
  document.getElementById(id).style.display = id === 'detailMessages' ? 'flex' : 'block';
  document.querySelectorAll('.staff-sub-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const cid = currentDetailClientId;
  if (id === 'detailMessages') loadDetailMessages(cid);
  if (id === 'detailMedia')    loadDetailMedia(cid);
  if (id === 'detailTasks')    loadDetailTasks(cid);
  if (id === 'detailRequests') loadDetailRequests(cid);
  if (id === 'detailSchedule') loadDetailSchedule(cid);
  if (id === 'detailDocuments') loadDetailDocuments(cid);
    if (id === 'detailDocuments') loadDetailDocuments(cid);
  if (id === 'detailPayments') loadDetailPayments(cid);
}

// Redefines showClientDetail so the new "detailDocuments" panel
// starts hidden correctly when a client is opened, same as the others.
function showClientDetail(clientId, clientName, photo) {
  currentDetailClientId = clientId;
  document.getElementById('clientListView').style.display = 'none';
  document.getElementById('clientDetailView').classList.remove('hidden');
  document.getElementById('detailClientName').textContent = clientName;
  document.getElementById('detailClientId').textContent   = clientId;
  document.querySelectorAll('.staff-sub-tab').forEach(b => b.classList.remove('active'));
  document.querySelector('.staff-sub-tab').classList.add('active');
    ['detailMessages','detailMedia','detailTasks','detailRequests','detailSchedule','detailDocuments','detailPayments']
    .forEach(id => document.getElementById(id).style.display = 'none');
  document.getElementById('detailMessages').style.display = 'flex';
  loadDetailMessages(clientId);
}

async function requestPayment() {
  const clientId  = sessionStorage.getItem('clientId');
  const amount    = document.getElementById('payReqAmount').value.trim();
  const desc      = document.getElementById('payReqDescription').value.trim();
  const method    = document.getElementById('payReqMethod').value;
  const successEl = document.getElementById('payReqSuccess');
  const errorEl   = document.getElementById('payReqError');
  errorEl.textContent = ''; successEl.textContent = '';
  if (!amount) { errorEl.textContent = 'Amount is required.'; return; }
  const reqId = 'PR' + Date.now();
  successEl.textContent = 'Sending...';
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Payment Requests',
        row:[reqId, clientId, 'Client', amount, desc, method, 'Requested', formatDateTimeStamp(), '', ''] })
    });
    successEl.textContent = 'Payment request sent!';
    document.getElementById('payReqAmount').value = '';
    document.getElementById('payReqDescription').value = '';
    setTimeout(() => { successEl.textContent = ''; loadClientPayments(clientId); }, 2000);
  } catch(e) { errorEl.textContent = 'Error sending request.'; successEl.textContent = ''; }
}

async function loadClientPayments(clientId) {
  const el = document.getElementById('clientPaymentsList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows = await fetchSheet('Payment Requests');
    const reqs = rows.filter(r => r.c[1]?.v === clientId);
    if (!reqs.length) { el.innerHTML = '<div class="empty-state">No payment requests yet.</div>'; return; }
    el.innerHTML = reqs.map(row => {
      const amount   = row.c[3]?.v || '';
      const desc     = row.c[4]?.v || '';
      const method   = row.c[5]?.v || '';
      const status   = row.c[6]?.v || 'Requested';
      const response = row.c[8]?.v || '';
      const isLink   = method === 'Payment Link' && status === 'Approved' && response;
      return `<div style="background:#FFFFFF;border:1px solid #E3DED4;padding:1rem;margin-bottom:0.6rem;">
        <div style="color:#1A1A1A;font-size:0.9rem;margin-bottom:0.2rem;">$${amount} — ${desc}</div>
        <div style="color:#999;font-size:0.72rem;margin-bottom:0.4rem;">${method} · ${status}</div>
        ${status === 'Approved' && response ? (isLink
          ? `<a href="${response}" target="_blank" class="btn" style="display:block;text-align:center;text-decoration:none;">PAY NOW</a>`
          : `<div style="color:#1A1A1A;font-size:0.82rem;white-space:pre-wrap;background:#FAF8F5;border:1px solid #E3DED4;padding:0.6rem;">${response}</div>`)
          : ''}
      </div>`;
    }).join('');
  } catch(e) { el.innerHTML = '<div class="empty-state">Error loading payments.</div>'; }
}

async function loadDetailPayments(clientId) {
  const el = document.getElementById('detailPaymentsList');
  el.innerHTML = '<div class="empty-state">Loading...</div>';
  try {
    const rows = await fetchSheet('Payment Requests');
    const reqs = rows.filter(r => r.c[1]?.v === clientId);
    if (!reqs.length) { el.innerHTML = '<div class="empty-state">No payment requests yet.</div>'; return; }
    el.innerHTML = reqs.map(row => {
      const reqId    = row.c[0]?.v || '';
      const by       = row.c[2]?.v || '';
      const amount   = row.c[3]?.v || '';
      const desc     = row.c[4]?.v || '';
      const method   = row.c[5]?.v || '';
      const status   = row.c[6]?.v || 'Requested';
      const response = row.c[8]?.v || '';
      if (status === 'Requested') {
        return `<div style="background:#FFFFFF;border:1px solid #E3DED4;padding:1rem;margin-bottom:0.6rem;">
          <div style="color:#1A1A1A;font-size:0.9rem;margin-bottom:0.2rem;">$${amount} — ${desc}</div>
          <div style="color:#999;font-size:0.72rem;margin-bottom:0.5rem;">Requested by ${by} · ${method}</div>
          <label style="color:#999;font-size:0.68rem;letter-spacing:0.15em;display:block;margin-bottom:0.3rem;">RESPONSE (LINK OR ACCOUNT DETAILS)</label>
          <textarea id="payResponse_${reqId}" style="width:100%;background:#FAF8F5;border:1px solid #DDD5C7;color:#1A1A1A;padding:0.6rem;font-family:Georgia,serif;font-size:0.82rem;min-height:60px;margin-bottom:0.5rem;"></textarea>
          <button class="btn btn-half" style="background:#4CAF50;color:#fff;" onclick="respondToPayment('${reqId}','Approved','${clientId}')">APPROVE</button>
          <button class="btn btn-half" style="background:#E05757;color:#fff;" onclick="respondToPayment('${reqId}','Rejected','${clientId}')">REJECT</button>
        </div>`;
      }
      return `<div style="background:#FFFFFF;border:1px solid #E3DED4;padding:1rem;margin-bottom:0.6rem;">
        <div style="color:#1A1A1A;font-size:0.9rem;margin-bottom:0.2rem;">$${amount} — ${desc}</div>
        <div style="color:#999;font-size:0.72rem;margin-bottom:0.4rem;">${method} · ${status}</div>
        ${response ? `<div style="color:#1A1A1A;font-size:0.82rem;white-space:pre-wrap;background:#FAF8F5;border:1px solid #E3DED4;padding:0.6rem;">${response}</div>` : ''}
      </div>`;
    }).join('');
  } catch(e) { el.innerHTML = '<div class="empty-state">Error loading payments.</div>'; }
}

async function sendPaymentForDetail() {
  const clientId  = currentDetailClientId;
  const amount    = document.getElementById('staffPayAmount').value.trim();
  const desc      = document.getElementById('staffPayDescription').value.trim();
  const method    = document.getElementById('staffPayMethod').value;
  const successEl = document.getElementById('staffPaySuccess');
  const errorEl   = document.getElementById('staffPayError');
  errorEl.textContent = ''; successEl.textContent = '';
  if (!amount) { errorEl.textContent = 'Amount is required.'; return; }
  const reqId = 'PR' + Date.now();
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ sheet:'Payment Requests',
        row:[reqId, clientId, 'PAL', amount, desc, method, 'Requested', formatDateTimeStamp(), '', ''] })
    });
    successEl.textContent = 'Payment request sent!';
    document.getElementById('staffPayAmount').value = '';
    document.getElementById('staffPayDescription').value = '';
    setTimeout(() => { successEl.textContent = ''; loadDetailPayments(clientId); }, 2000);
  } catch(e) { errorEl.textContent = 'Error sending.'; successEl.textContent = ''; }
}

async function respondToPayment(requestId, status, clientId) {
  const textEl = document.getElementById('payResponse_' + requestId);
  const responseInfo = textEl ? textEl.value.trim() : '';
  try {
    await fetch(SCRIPT_URL, { method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ action:'updateRow', sheet:'Payment Requests',
        idField:'RequestID', id:requestId,
        updates:{ Status: status, ResponseInfo: responseInfo, ResponseDate: formatDateTimeStamp() } })
    });
    setTimeout(() => loadDetailPayments(clientId), 800);
  } catch(e) { alert('Error updating payment. Please try again.'); }
} function wsClean(v){return (v==null?'':v).toString().replace(/^'/,'').trim();} function upsertWorkCache(s){const i=workSessionsCache.findIndex(x=>x.id===s.id);if(i>=0)workSessionsCache[i]=s;else workSessionsCache.push(s);} async function loadWorkSessions(){try{const rows=await fetchSheet(WS_SHEET);const fresh=rows.map(r=>({id:wsClean(r.c[0]?.v),jobType:wsClean(r.c[1]?.v),jobId:wsClean(r.c[2]?.v),clientId:wsClean(r.c[3]?.v),mode:wsClean(r.c[4]?.v),start:wsClean(r.c[5]?.v),end:wsClean(r.c[6]?.v),hours:parseFloat(r.c[7]?.v)||0,startLoc:wsClean(r.c[8]?.v),endLoc:wsClean(r.c[9]?.v),notes:wsClean(r.c[10]?.v),source:wsClean(r.c[11]?.v)})).filter(s=>s.id&&s.id!=='SessionID');workSessionsCache=fresh;Object.values(workLocal).forEach(l=>{if(Date.now()-l._ts<90000)upsertWorkCache(l);});}catch(e){}return workSessionsCache;} function workSessionMs(s){const a=new Date(s.start).getTime();if(isNaN(a))return s.hours*3600000;if(!s.end)return Math.max(0,Date.now()-a);const b=new Date(s.end).getTime();return isNaN(b)?s.hours*3600000:Math.max(0,b-a);} function workState(jobId,status){const ss=workSessionsCache.filter(s=>s.jobId===jobId);const open=ss.find(s=>!s.end);const ms=ss.reduce((t,s)=>t+workSessionMs(s),0);const done=['Done','Realizada','Completed'].includes((status||'').toString());const state=done?'done':open?'running':ss.length?'paused':'idle';return {state,ms,open,sessions:ss};} function fmtDur(ms){const m=Math.floor(ms/60000);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';} function workSetJobStatus(jobType,jobId,status){if(jobType==='Request')postNoWait({action:'updateRow',sheet:'Requests',idField:'RequestID',id:jobId,updates:{Status:status}});else if(jobType==='Appointment'&&jobId.startsWith('APPT'))postNoWait({action:'updateRow',sheet:'Schedule',idField:'ApptID',id:jobId,updates:{Status:status==='Done'?'Realizada':status}});} async function workStart(jobType,jobId,clientId,mode,label,source){if(workState(jobId).open)return null;const loc=mode==='On-site'?await captureCurrentLocation():'';const s={id:'WS'+Date.now(),jobType,jobId,clientId,mode,start:new Date().toISOString(),end:'',hours:0,startLoc:loc,endLoc:'',notes:label||'',source:source||'App',_ts:Date.now()};workLocal[s.id]=s;upsertWorkCache(s);postNoWait({sheet:WS_SHEET,row:[s.id,jobType,jobId,clientId,mode,"'"+s.start,'','',loc,'',s.notes,s.source]});workSetJobStatus(jobType,jobId,'In Progress');return s;} async function workEnd(jobId){const open=workState(jobId).open;if(!open)return null;const loc=open.mode==='On-site'?await captureCurrentLocation():'';const end=new Date();const startD=new Date(open.start);const hours=parseFloat(((end-startD)/3600000).toFixed(2));const s=Object.assign({},open,{end:end.toISOString(),hours,endLoc:loc,_ts:Date.now()});workLocal[s.id]=s;upsertWorkCache(s);postNoWait({action:'updateRow',sheet:WS_SHEET,idField:'SessionID',id:s.id,updates:{End:"'"+s.end,Hours:hours,EndLocation:loc}});const t=d=>d.toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'});const locInfo=s.mode==='On-site'?'Check-in: '+(s.startLoc||'n/a')+' | Check-out: '+(loc||'n/a'):'';postNoWait({sheet:'Time Log',row:['L'+Date.now(),s.clientId,formatDateOnly(end),s.mode==='On-site'?'On-site Service':'Online Service',hours,'Job '+s.jobId,s.notes||s.jobId,t(startD),t(end),locInfo]});return s;} async function workPause(jobType,jobId){return workEnd(jobId);} async function workFinish(jobType,jobId){await workEnd(jobId);workSetJobStatus(jobType,jobId,'Done');} function workTick(){document.querySelectorAll('[data-work-live]').forEach(el=>{const st=workState(el.getAttribute('data-work-live'));if(st.state==='running')el.textContent=fmtDur(st.ms);});} function captureCurrentLocation(){
  return new Promise(resolve => {
    if (!navigator.geolocation) { resolve(''); return; }
    navigator.geolocation.getCurrentPosition(
      pos => {
        const lat = pos.coords.latitude, lng = pos.coords.longitude;
        if (typeof google !== 'undefined' && google.maps) {
          const geocoder = new google.maps.Geocoder();
          geocoder.geocode({ location: { lat, lng } }, (results, status) => {
            if (status === 'OK' && results[0]) resolve(results[0].formatted_address);
            else resolve(lat.toFixed(6) + ',' + lng.toFixed(6));
          });
        } else {
          resolve(lat.toFixed(6) + ',' + lng.toFixed(6));
        }
      },
      () => resolve(''),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });
} function reqStatusOf(id,sheetStatus){const l=reqStatusLocal[id];return (l&&Date.now()-l.ts<90000)?l.status:sheetStatus;} function reqSetStatus(id,status){reqStatusLocal[id]={status,ts:Date.now()};} function reqLabel(text){const m=text.match(/^Service:\s*(.+?)\s*\(/m);return m?m[1]:text.split(String.fromCharCode(10))[0].slice(0,40);} function staffJobControls(id){const j=staffReqCache[id];const st=reqStatusOf(id,j.status);const w=workState(id,st);const btn=(label,act,bg)=>`<button class="btn btn-sm" style="width:auto;margin:0.3rem 0.3rem 0 0;${bg?'background:'+bg+';color:#fff;':''}" onclick="reqJobAction('${id}','${act}')">${label}</button>`;const modeSel=`<select id="mode_${id}" class="phase-status-select" onchange="reqSetMode('${id}',this.value)">${['On-site','Online'].map(m=>`<option value="${m}" ${m===j.mode?'selected':''}>${m}</option>`).join('')}</select>`;const onsite=j.mode==='On-site';let html='<div style="margin-top:0.6rem;padding-top:0.6rem;border-top:1px dashed #E3DED4;">';if(st==='New'){html+=`<div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">${modeSel}${btn('CONFIRM &amp; SCHEDULE','confirm','#2196F3')}</div>`;}else if(w.state==='running'){html+=`<div style="color:#2E7D32;font-size:0.8rem;font-weight:bold;">&#9679; ${onsite?'On site':'Working'} &middot; <span data-work-live="${id}">${fmtDur(w.ms)}</span></div>${btn('PAUSE','pause','#FF9800')}${btn(onsite?'CHECK OUT &amp; FINISH':'FINISH','finish','#4CAF50')}`;}else if(w.state==='paused'){html+=`<div style="color:#E8A000;font-size:0.8rem;font-weight:bold;">&#10073;&#10073; Paused &middot; ${fmtDur(w.ms)} so far</div>${btn(onsite?'CHECK IN AGAIN':'RESUME','start','#2196F3')}${btn('FINISH','finish','#4CAF50')}`;}else if(w.state==='done'){html+=`<div style="color:#2E7D32;font-size:0.8rem;">&#10003; Completed &middot; total ${fmtDur(w.ms)}</div>`;}else{html+=`<div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">${modeSel}${btn(onsite?'CHECK IN':'START','start','#4CAF50')}</div>`;}return html+'</div>';} function reqSetMode(id,mode){const j=staffReqCache[id];if(!j)return;j.mode=mode;postNoWait({action:'updateRow',sheet:'Requests',idField:'RequestID',id,updates:{Mode:mode}});renderStaffRequestsFromCache();} async function reqJobAction(id,act){const j=staffReqCache[id];if(!j)return;const el=document.getElementById('staffRequestsList');if(act==='confirm'){const parts=(j.when||'').split(' ');const date=parts[0]||'';const time=(parts[1]||'').slice(0,5);postNoWait({sheet:'Schedule',row:[j.clientId,date,time,j.label,j.text,j.where,'Scheduled','',id,j.mode]});postNoWait({action:'updateRow',sheet:'Requests',idField:'RequestID',id,updates:{Status:'Confirmed',Mode:j.mode}});postNoWait({action:'sendNotification',target:'specific',clientId:j.clientId,title:'Request Confirmed',message:`Your request "${j.label}" is confirmed for ${j.when||'the agreed date'}.`});reqSetStatus(id,'Confirmed');calAllAppts.push({ClientID:j.clientId,Date:date,Time:time,Type:j.label,Notes:j.text,Location:j.where,Status:'Scheduled',ApptID:id});renderCalGrid();}else if(act==='start'){if(el)el.style.opacity='0.6';await workStart('Request',id,j.clientId,j.mode,j.label,'Requests');reqSetStatus(id,'In Progress');}else if(act==='pause'){if(el)el.style.opacity='0.6';await workPause('Request',id);}else if(act==='finish'){if(!confirm('Finish this service? The total time will be saved.'))return;if(el)el.style.opacity='0.6';await workFinish('Request',id);reqSetStatus(id,'Done');}if(el)el.style.opacity='1';renderStaffRequestsFromCache();} function renderStaffRequestsFromCache(){const el=document.getElementById('staffRequestsList');if(!el)return;const ids=Object.keys(staffReqCache).filter(id=>{const st=reqStatusOf(id,staffReqCache[id].status);return st!=='Cancelled'&&(st!=='Done'||Date.now()-(reqStatusLocal[id]?.ts||0)<90000);});if(!ids.length){el.innerHTML='<div class="empty-state">No open requests.</div>';return;}el.innerHTML=ids.slice().reverse().map(id=>{const j=staffReqCache[id];const st=reqStatusOf(id,j.status);return renderRequestItem(j.row,true).replace(/<span class="task-status [^"]*">[^<]*<\/span>/,`<span class="task-status ${st==='New'?'task-status-todo':st==='Done'?'task-status-done':'task-status-ongoing'}">${st}</span>`).replace(/<\/div>$/,`${staffJobControls(id)}<div style="margin-top:0.5rem;"><select class="phase-status-select" onchange="reqSetStatus('${id}',this.value);updateRequestStatus('${id}',this.value)">${['New','Confirmed','In Progress','Done','Cancelled'].map(s=>`<option value="${s}" ${s===st?'selected':''}>${s}</option>`).join('')}</select></div></div>`);}).join('');} function calJobOf(a){const id=(a.ApptID||'').toString().trim();const jobId=id||('S|'+(a.ClientID||'')+'|'+(a.Date||'')+'|'+(a.Time||''));const jobType=id.startsWith('R')?'Request':'Appointment';const t=((a.Type||'')+' '+(a.Location||'')).toLowerCase();const mode=(a.Mode||'').toString().trim()||((t.includes('online')||t.includes('remote')||t.includes('phone'))?'Online':'On-site');return {jobId,jobType,mode,clientId:(a.ClientID||'').toString(),label:(a.Type||'Appointment').toString(),status:(a.Status||'').toString()};} function calJobControls(i){const a=calDayCache[i];const j=calJobOf(a);const st=(a._localStatus&&Date.now()-a._localTs<90000)?a._localStatus:j.status;const w=workState(j.jobId,st);const onsite=j.mode==='On-site';const btn=(label,act,bg)=>`<button class="btn btn-sm" style="width:auto;margin:0.3rem 0.3rem 0 0;background:${bg};color:#fff;" onclick="calJobAction(${i},'${act}')">${label}</button>`;const modeSel=`<select class="phase-status-select" onchange="calSetMode(${i},this.value)">${['On-site','Online'].map(m=>`<option value="${m}" ${m===j.mode?'selected':''}>${m}</option>`).join('')}</select>`;let h='<div style="margin-top:0.5rem;padding-top:0.5rem;border-top:1px dashed #E3DED4;">';if(w.state==='running'){h+=`<div style="color:#2E7D32;font-size:0.8rem;font-weight:bold;">&#9679; ${onsite?'On site':'Working'} &middot; <span data-work-live="${j.jobId}">${fmtDur(w.ms)}</span></div>${btn('PAUSE','pause','#FF9800')}${btn(onsite?'CHECK OUT &amp; FINISH':'FINISH','finish','#4CAF50')}`;}else if(w.state==='paused'){h+=`<div style="color:#E8A000;font-size:0.8rem;font-weight:bold;">&#10073;&#10073; Paused &middot; ${fmtDur(w.ms)} so far</div>${btn(onsite?'CHECK IN AGAIN':'RESUME','start','#2196F3')}${btn('FINISH','finish','#4CAF50')}`;}else if(w.state==='done'){h+=`<div style="color:#2E7D32;font-size:0.8rem;">&#10003; Completed${w.ms?' &middot; total '+fmtDur(w.ms):''}</div>`;}else{h+=`<div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">${modeSel}${btn(onsite?'CHECK IN':'START','start','#4CAF50')}</div>`;}return h+'</div>';} function renderCalDayDetail(){const el=document.getElementById('calDayDetail');if(!el||!calLastDay)return;if(!calDayCache.length){el.innerHTML='<div class="empty-state">No appointments this day.</div>';return;}el.innerHTML=calDayCache.map((a,i)=>`<div class="cal-appt-card"><div class="cal-appt-client">${CLIENT_NAMES[a.ClientID]||a.ClientID}</div><div>${a.Time||''} ${a.Type?'&middot; '+a.Type:''}</div>${a.Location?`<div>&#128205; ${a.Location}</div>`:''}${a.Notes?`<div style="white-space:pre-wrap;">${linkify(a.Notes)}</div>`:''}<div class="cal-appt-status">${(a._localStatus&&Date.now()-a._localTs<90000)?a._localStatus:(a.Status||'')}</div>${calJobControls(i)}</div>`).join('');} function calSetMode(i,mode){const a=calDayCache[i];if(!a)return;a.Mode=mode;const id=(a.ApptID||'').toString().trim();if(id.startsWith('R'))postNoWait({action:'updateRow',sheet:'Requests',idField:'RequestID',id,updates:{Mode:mode}});if(id)postNoWait({action:'updateRow',sheet:'Schedule',idField:'ApptID',id,updates:{Mode:mode}});renderCalDayDetail();} async function calJobAction(i,act){const a=calDayCache[i];if(!a)return;const j=calJobOf(a);const el=document.getElementById('calDayDetail');if(el)el.style.opacity='0.6';if(act==='start'){await workStart(j.jobType,j.jobId,j.clientId,j.mode,j.label,'Calendar');a._localStatus='In Progress';a._localTs=Date.now();if(j.jobType==='Request'&&typeof reqSetStatus==='function')reqSetStatus(j.jobId,'In Progress');}else if(act==='pause'){await workPause(j.jobType,j.jobId);}else if(act==='finish'){if(!confirm('Finish this service? The total time will be saved.')){if(el)el.style.opacity='1';return;}await workFinish(j.jobType,j.jobId);a._localStatus=j.jobType==='Request'?'Done':'Realizada';a._localTs=Date.now();if(j.jobType==='Request'){if(typeof reqSetStatus==='function')reqSetStatus(j.jobId,'Done');postNoWait({action:'updateRow',sheet:'Schedule',idField:'ApptID',id:j.jobId,updates:{Status:'Realizada'}});}}if(el)el.style.opacity='1';renderCalDayDetail();if(typeof renderStaffRequestsFromCache==='function')renderStaffRequestsFromCache();} function workOpenSession(jobType,jobId,clientId,mode,label,source,loc){if(workState(jobId).open)return;const s={id:'WS'+Date.now(),jobType,jobId,clientId,mode,start:new Date().toISOString(),end:'',hours:0,startLoc:loc||'',endLoc:'',notes:label||'',source:source||'Log Activity',_ts:Date.now()};workLocal[s.id]=s;upsertWorkCache(s);postNoWait({sheet:WS_SHEET,row:[s.id,jobType,jobId,clientId,mode,"'"+s.start,'','',s.startLoc,'',s.notes,s.source]});workSetJobStatus(jobType,jobId,'In Progress');if(jobType==='Request'&&typeof reqSetStatus==='function')reqSetStatus(jobId,'In Progress');} function workCloseSession(jobId,loc){const open=workState(jobId).open;if(!open)return;const end=new Date();const hours=parseFloat(((end-new Date(open.start))/3600000).toFixed(2));const s=Object.assign({},open,{end:end.toISOString(),hours,endLoc:loc||'',_ts:Date.now()});workLocal[s.id]=s;upsertWorkCache(s);postNoWait({action:'updateRow',sheet:WS_SHEET,idField:'SessionID',id:s.id,updates:{End:"'"+s.end,Hours:hours,EndLocation:loc||''}});} function actBuildLinkOptions(clientId){const opts=[];Object.values(typeof staffReqCache==='object'?staffReqCache:{}).forEach(j=>{const st=reqStatusOf(j.id,j.status);if(j.clientId===clientId&&st!=='Done'&&st!=='Cancelled')opts.push({jobType:'Request',jobId:j.id,mode:j.mode,label:j.label,text:'Request: '+j.label+(j.when?' ('+j.when+')':'')});});const now=new Date();now.setHours(0,0,0,0);calAllAppts.forEach(a=>{if((a.ClientID||'')!==clientId)return;const d=parseAUDate(a.Date||'');if(!d||d<new Date(now.getTime()-86400000)||d>new Date(now.getTime()+30*86400000))return;const st=(a.Status||'').toString();if(st==='Realizada'||st==='Cancelled'||st==='No Show')return;const j=calJobOf(a);if(j.jobType==='Request'&&opts.some(o=>o.jobId===j.jobId))return;opts.push({jobType:j.jobType,jobId:j.jobId,mode:j.mode,label:j.label,text:'Appointment: '+(a.Date||'')+' '+(a.Time||'')+' '+j.label});});return opts;} function actLinkValue(){const sel=document.getElementById('actLink');if(!sel||sel.value==='')return null;return actLinkOptions[parseInt(sel.value)]||null;} async function fillRequestServiceSelect(preselect){const sel=document.getElementById('requestService');if(!sel)return;if(!catalogData.length){try{const rows=await fetchSheet('Catalog');catalogData=rows.map(r=>({pillar:(r.c[0]?.v||'').toString().trim(),service:(r.c[1]?.v||'').toString().trim(),desc:(r.c[2]?.v||'').toString(),active:(r.c[3]?.v||'Yes').toString().trim().toLowerCase(),order:parseFloat(r.c[4]?.v)||99})).filter(s=>s.pillar&&s.service&&s.pillar!=='Pillar'&&s.active!=='no').filter(s=>!/meeting/i.test(s.service));}catch(e){}}const keep=preselect||sel.value;const pillars=[...new Set(catalogData.map(s=>s.pillar))];sel.innerHTML='<option value="">Select a service...</option>'+pillars.map(p=>`<optgroup label="${p}">`+catalogData.filter(s=>s.pillar===p).sort((a,b)=>a.order-b.order).map(s=>`<option value="${s.service} (${s.pillar})">${s.service}</option>`).join('')+'</optgroup>').join('')+'<option value="Other">Other (describe below)</option>';if(keep)sel.value=keep;} function clientStatusLabel(s){return s==='New'?'Requested':s;} function clientWorkLine(jobId,status){const w=workState(jobId,status);if(w.state==='running')return `<div style="color:#2E7D32;font-size:0.78rem;font-weight:bold;margin-top:0.25rem;">&#9679; In progress &middot; <span data-work-live="${jobId}">${fmtDur(w.ms)}</span></div>`;if(w.state==='paused')return `<div style="color:#E8A000;font-size:0.78rem;font-weight:bold;margin-top:0.25rem;">&#10073;&#10073; Paused &middot; ${fmtDur(w.ms)} so far</div>`;if(w.state==='done'&&w.ms)return `<div style="color:#2E7D32;font-size:0.78rem;margin-top:0.25rem;">&#10003; Completed &middot; total ${fmtDur(w.ms)}</div>`;return '';} function clientRequestCard(r){const id=(r.c[0]?.v||'').toString();const st=(r.c[5]?.v||'New').toString();return renderRequestItem(r,false).replace(/<span class="task-status ([^"]*)">[^<]*<\/span>/,`<span class="task-status $1">${clientStatusLabel(st)}</span>`).replace(/<\/div>$/,clientWorkLine(id,st)+'</div>');} async function loadClientTotalHours(clientId){try{const res=await fetch(`${SCRIPT_URL}?action=getTimeLog&clientId=${encodeURIComponent(clientId)}&t=${Date.now()}`);const json=await res.json();const total=(json.data||[]).reduce((t,l)=>t+(parseFloat(l['Hours'])||0),0);const el=document.getElementById('sumTotalHours');if(el)el.textContent=decimalToHHMM(total);}catch(e){}} async function renderClientServicesBlock(clientId){const el=document.getElementById('servicesList');if(!el)return;try{const [rows]=await Promise.all([fetchSheet('Requests'),loadWorkSessions()]);const items=rows.filter(r=>r.c[1]?.v===clientId&&(r.c[0]?.v||'').toString().startsWith('R')&&(r.c[5]?.v||'')!=='Cancelled').slice().reverse().slice(0,5);const billed=el.innerHTML.includes('service-item')?`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;padding:0.9rem 1rem 0.2rem;">BILLED SERVICES</div>`+el.innerHTML:'';const reqHtml=items.length?items.map(clientRequestCard).join('')+`<div style="padding:0.4rem 1rem;"><button class="about-link-btn" onclick="showTab('requests',document.querySelector('#clientNav .nav-item-btn[onclick*=&quot;requests&quot;]'))">SEE ALL REQUESTS</button></div>`:'<div class="empty-state">No services requested yet.</div>';el.innerHTML=reqHtml+billed;}catch(e){}} async function loadPayCache(){try{const rows=await fetchSheet('Payment Requests');payCache=rows.map(r=>({id:wsClean(r.c[0]?.v),clientId:wsClean(r.c[1]?.v),amount:wsClean(r.c[3]?.v),desc:wsClean(r.c[4]?.v),method:wsClean(r.c[5]?.v),status:wsClean(r.c[6]?.v),response:wsClean(r.c[8]?.v),job:wsClean(r.c[10]?.v),kind:wsClean(r.c[11]?.v)})).filter(p=>p.id&&p.id!=='RequestID');Object.values(payLocal).forEach(l=>{if(Date.now()-l._ts<90000){const i=payCache.findIndex(p=>p.id===l.id);if(i>=0)payCache[i]=l;else payCache.push(l);}});}catch(e){}return payCache;} function payLinesHtml(jobId,forStaff){return payCache.filter(p=>p.job===jobId&&p.status!=='Rejected').map(p=>{const paid=p.status==='Paid';let h=`<div style="font-size:0.78rem;margin-top:0.35rem;color:${paid?'#2E7D32':'#8a6a3d'};">${paid?'&#10003;':'&#9679;'} ${p.kind||'Payment'} ${paid?'paid':'due'}: $${p.amount}`;if(!paid&&!forStaff&&/^https?:/.test(p.response))h+=` <a href="${p.response}" target="_blank" rel="noopener" style="background:#D4A574;color:#1A1A1A;padding:0.2rem 0.6rem;text-decoration:none;font-size:0.7rem;letter-spacing:0.1em;margin-left:0.4rem;">PAY NOW</a>`;if(!paid&&!forStaff&&!/^https?:/.test(p.response))h+=` <span style="color:#999;">(details in Payments)</span>`;if(!paid&&forStaff)h+=` <button class="btn btn-sm" style="width:auto;margin:0 0 0 0.4rem;padding:0.25rem 0.6rem;background:#4CAF50;color:#fff;" onclick="payMarkPaid('${p.id}')">MARK PAID</button>`;return h+'</div>';}).join('');} function payRerender(){if(typeof renderStaffRequestsFromCache==='function')renderStaffRequestsFromCache();if(typeof renderCalDayDetail==='function')renderCalDayDetail();} function payMarkPaid(id){const p=payCache.find(x=>x.id===id);if(!p||!confirm('Mark this payment as paid?'))return;const u=Object.assign({},p,{status:'Paid',_ts:Date.now()});payLocal[id]=u;const i=payCache.findIndex(x=>x.id===id);payCache[i]=u;postNoWait({action:'updateRow',sheet:'Payment Requests',idField:'RequestID',id,updates:{Status:'Paid',ResponseDate:formatDateTimeStamp()}});payRerender();} function paySend(jobId,clientId,label,kind){const amount=(prompt(kind+' amount for "'+label+'" (AUD):')||'').replace('$','').trim();if(!amount)return;const link=(prompt('Paste the payment link. Leave empty to send PayID or bank details later from the client Payments tab.')||'').trim();const p={id:'PR'+Date.now(),clientId,amount,desc:kind+': '+label,method:link?'Payment Link':'Bank Transfer',status:link?'Approved':'Requested',response:link,job:jobId,kind,_ts:Date.now()};payLocal[p.id]=p;payCache.push(p);postNoWait({sheet:'Payment Requests',row:[p.id,clientId,'PAL',amount,p.desc,p.method,p.status,formatDateTimeStamp(),link,link?formatDateTimeStamp():'',jobId,kind]});postNoWait({action:'sendNotification',target:'specific',clientId,title:kind+' request',message:kind+' of $'+amount+' for '+label+(link?'. Tap to pay in your portal.':'. Details will follow in your portal.')});payRerender();} async function loadClientPaymentsView(clientId){const el=document.getElementById('tabPayments');if(!el)return;el.innerHTML='<div class="section-title" style="border-top:none;padding-top:1rem;">PAYMENTS</div><div class="empty-state">Loading...</div>';await loadPayCache();const mine=payCache.filter(p=>p.clientId===clientId&&p.status!=='Rejected');const due=mine.filter(p=>p.status!=='Paid');const paid=mine.filter(p=>p.status==='Paid');const balance=due.reduce((t,p)=>t+(parseFloat(p.amount)||0),0);const esc=s=>(s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;');const card=p=>{const isLink=/^https?:/.test(p.response);let h=`<div style="background:#FFFFFF;border:1px solid #E3DED4;border-left:3px solid #D4A574;padding:1rem;margin:0 1rem 0.6rem;"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.5rem;"><div style="color:#1A1A1A;font-size:0.88rem;">${esc(p.desc)||'Payment'}</div><div style="color:#1A1A1A;font-size:1.1rem;white-space:nowrap;">$${esc(p.amount)}</div></div><div style="color:#8a6a3d;font-size:0.72rem;margin-top:0.25rem;letter-spacing:0.05em;">${(()=>{const dd=p.status!=='Paid'&&p.due?parseAUDate(String(p.due).slice(0,10)):null;const t=new Date();t.setHours(0,0,0,0);const n=dd&&dd<t?Math.floor((t-dd)/864e5):0;return n?'<span style="color:#c0392b;font-weight:600;">OVERDUE · '+n+' day'+(n===1?'':'s')+'</span> · ':'';})()}${p.due?'Due '+esc(p.due):'Due on receipt'}</div>`;if(isLink)h+=`<a href="${p.response}" target="_blank" rel="noopener" class="btn" style="display:block;text-align:center;text-decoration:none;margin-top:0.7rem;">PAY NOW</a>`;else if(p.response)h+=`<div style="color:#1A1A1A;font-size:0.8rem;white-space:pre-wrap;background:#FAF8F5;border:1px solid #E3DED4;padding:0.6rem;margin-top:0.6rem;">${esc(p.response)}</div>`;else h+=`<div style="color:#999;font-size:0.75rem;margin-top:0.5rem;font-style:italic;">Payment details will be shared here shortly.</div>`;return h+'</div>';};const paidRow=p=>`<div style="display:flex;justify-content:space-between;gap:0.5rem;padding:0.6rem 1rem;border-bottom:1px solid #EDE9E1;font-size:0.8rem;"><span style="color:#1A1A1A;">${esc(p.desc)||'Payment'}</span><span style="color:#2E7D32;white-space:nowrap;">&#10003; $${esc(p.amount)}</span></div>`;el.innerHTML=`<div class="section-title" style="border-top:none;padding-top:1rem;">BALANCE DUE</div><div class="card" style="margin:0 1rem 0.8rem;"><div class="card-value">$${balance.toFixed(2)}</div><div class="card-sub">${due.length?due.length+' payment'+(due.length===1?'':'s')+' pending':'all paid, thank you'}</div></div><div class="section-title">TO PAY</div>${due.length?due.map(card).join(''):'<div class="empty-state">Nothing to pay right now.</div>'}<div class="section-title">PAID</div>${paid.length?paid.slice().reverse().map(paidRow).join(''):'<div class="empty-state">No payments yet.</div>'}`;} function photoize(h){return h.split('[photo:').map((part,i)=>{if(i===0)return part;const end=part.indexOf(']');const id=end<0?'':part.slice(0,end);if(!id||!/^[A-Za-z0-9_-]+$/.test(id))return '[photo:'+part;return `<a href="https://drive.google.com/file/d/${id}/view" target="_blank" rel="noopener"><img src="https://drive.google.com/thumbnail?id=${id}&sz=w600" alt="Photo" loading="lazy" style="display:block;width:100%;max-width:240px;border-radius:6px;margin:0.2rem 0;"></a>`+part.slice(end+1);}).join('');} function shrinkImage(file){return new Promise(resolve=>{const fallback=()=>{const r=new FileReader();r.onload=()=>resolve({data:r.result.split(',')[1],type:file.type||'image/jpeg',name:file.name});r.onerror=()=>resolve(null);r.readAsDataURL(file);};try{const url=URL.createObjectURL(file);const img=new Image();img.onload=()=>{try{const max=1600;const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);resolve({data:c.toDataURL('image/jpeg',0.82).split(',')[1],type:'image/jpeg',name:(file.name||'photo').replace(/[.][^.]*$/,'')+'.jpg'});}catch(e){fallback();}};img.onerror=()=>{URL.revokeObjectURL(url);fallback();};img.src=url;}catch(e){fallback();}});} function pickMsgPhoto(who){let inp=document.getElementById('msgPhotoInput');if(!inp){inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.id='msgPhotoInput';inp.style.display='none';document.body.appendChild(inp);}inp.onchange=e=>{const f=e.target.files[0];inp.value='';if(f)sendMsgPhoto(f,who);};inp.click();} async function sendMsgPhoto(file,who){const isStaff=who==='staff';const clientId=isStaff?currentDetailClientId:sessionStorage.getItem('clientId');if(!clientId)return;const listEl=document.getElementById(isStaff?'detailMsgList':'messagesList');const ph=document.createElement('div');ph.className='msg-bubble '+(isStaff?'msg-pal':'msg-client');ph.innerHTML='<div class="msg-text">Uploading photo...</div>';listEl.appendChild(ph);listEl.scrollTop=listEl.scrollHeight;try{const img=await shrinkImage(file);if(!img)throw new Error('read');const resp=await postToScript({action:'uploadPhoto',clientId,fileName:img.name,mimeType:img.type,fileData:img.data,target:'clientMedia',caption:'Shared in messages',category:'Messages',uploadedBy:isStaff?'PAL':'Client'});const json=await resp.json();if(!json.success||!json.fileId)throw new Error('upload');const text='[photo:'+json.fileId+']';const ts=formatDateTimeStamp();ph.innerHTML=`${isStaff?'<div class="msg-sender">PAL</div>':''}<div class="msg-text">${linkify(text)}</div><div class="msg-time">${ts}</div>`;listEl.scrollTop=listEl.scrollHeight;postNoWait({sheet:'Messages',row:[clientId,isStaff?'PAL':'Client',text,ts]});}catch(e){ph.innerHTML='<div class="msg-text">Photo could not be sent. Please try again.</div>';}} function ensureStripStyle(){if(document.getElementById('csStyle'))return;const s=document.createElement('style');s.id='csStyle';s.textContent='.client-strip{display:flex;gap:0.9rem;overflow-x:auto;padding:0.8rem 1rem 0.7rem;-webkit-overflow-scrolling:touch;scrollbar-width:none;}.client-strip::-webkit-scrollbar{display:none;}.cs-item{flex:0 0 auto;width:66px;text-align:center;cursor:pointer;background:none;border:none;padding:0;font-family:Georgia,serif;}.cs-wrap{position:relative;width:58px;height:58px;margin:0 auto;}.cs-avatar{width:58px;height:58px;border-radius:50%;border:2px solid #D4A574;overflow:hidden;background:#EEE9E1;display:flex;align-items:center;justify-content:center;}.cs-avatar img{width:100%;height:100%;object-fit:cover;}.cs-avatar span{color:#1A1A1A;font-size:1.3rem;}.cs-name{color:#1A1A1A;font-size:0.66rem;margin-top:0.3rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.cs-badge{position:absolute;top:-3px;right:-3px;background:#C62828;color:#fff;border-radius:10px;font-size:0.6rem;min-width:18px;height:18px;line-height:18px;padding:0 4px;border:2px solid #FAF8F5;font-family:Georgia,serif;}.cs-item.active .cs-avatar{border-color:#1A1A1A;box-shadow:0 0 0 2px #D4A574;}';document.head.appendChild(s);} function renderClientStrips(){const html=stripClients.map((c,i)=>{const n=c.unread+c.newReq;return `<button class="cs-item${c.id===currentDetailClientId?' active':''}" onclick="openClientFromStrip(${i})" title="${c.name}"><div class="cs-wrap"><div class="cs-avatar">${c.photo?`<img src="https://drive.google.com/thumbnail?id=${c.photo}&sz=w120" alt="" loading="lazy">`:`<span>${c.name.charAt(0).toUpperCase()}</span>`}</div>${n?`<span class="cs-badge">${n}</span>`:''}</div><div class="cs-name">${c.name.split(' ')[0]}</div></button>`;}).join('');['staffClientStrip','staffClientStrip2'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=stripClients.length?html:'';});} async function loadClientStrips(){ensureStripStyle();try{const [rows,msgs]=await Promise.all([fetchSheet('Clients'),fetchSheet('Messages')]);let list=rows.map(r=>({id:(r.c[0]?.v||'').toString().trim(),name:(r.c[1]?.v||'').toString().trim(),photo:(r.c[11]?.v||'').toString().trim()})).filter(c=>c.id&&c.id!=='ClientID'&&!STAFF_IDS.includes(c.id));if(STAFF_PERMS.allowedClients!=='ALL'){const a=STAFF_PERMS.allowedClients.split(',').map(s=>s.trim());list=list.filter(c=>a.includes(c.id));}const unread={};msgs.forEach(r=>{const cid=(r.c[0]?.v||'').toString().trim();const from=(r.c[1]?.v||'').toString().trim();if(cid&&from!=='PAL'&&from!=='Staff'&&from!=='From'&&!r.c[4]?.v)unread[cid]=(unread[cid]||0)+1;});const reqNew={};Object.values(typeof staffReqCache==='object'?staffReqCache:{}).forEach(j=>{if(reqStatusOf(j.id,j.status)==='New')reqNew[j.clientId]=(reqNew[j.clientId]||0)+1;});list.forEach(c=>{c.name=c.name||c.id;c.unread=unread[c.id]||0;c.newReq=reqNew[c.id]||0;});stripClients=list.sort((a,b)=>(b.unread+b.newReq)-(a.unread+a.newReq));renderClientStrips();}catch(e){}} function openClientFromStrip(i){const c=stripClients[i];if(!c)return;goToStaffTab('staffClients');showClientDetail(c.id,c.name,c.photo);c.unread=0;renderClientStrips();} function applyKpiOverride(){Object.keys(kpiOverride).forEach(id=>{const el=document.getElementById(id);if(el)el.textContent=kpiOverride[id];});} function computeRequestKpis(){const ids=Object.keys(typeof staffReqCache==='object'?staffReqCache:{});let fresh=0,prog=0;ids.forEach(id=>{const j=staffReqCache[id];const st=reqStatusOf(id,j.status);const w=workState(id,st);if(st==='New')fresh++;else if(st!=='Done'&&st!=='Cancelled'&&(st==='In Progress'||w.state==='running'||w.state==='paused'))prog++;});kpiOverride.kpiRequests=String(fresh);kpiOverride.kpiProjects=String(prog);applyKpiOverride();} function calAvatar(cid,size){const c=clientPhotoMap[cid]||{name:CLIENT_NAMES[cid]||cid,photo:''};const n=(c.name||cid||'?').toString();return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;background:#EEE9E1;border:1.5px solid #D4A574;flex-shrink:0;font-size:${Math.round(size*0.45)}px;color:#1A1A1A;">${c.photo?`<img src="https://drive.google.com/thumbnail?id=${c.photo}&sz=w80" alt="" style="width:100%;height:100%;object-fit:cover;">`:n.charAt(0).toUpperCase()}</span>`;} function actSetClient(cid){const sel=document.getElementById('actClient');if(sel&&sel.value!==cid)sel.value=cid;const a=document.getElementById('calApptClient');if(a)a.value=cid;const allBox=document.getElementById('actNotifyAll');const t=document.getElementById('notifTarget');const s=document.getElementById('notifSpecificClient');if(t){t.value=(allBox&&allBox.checked)?'all':'specific';}if(s&&cid)s.value=cid;const d=document.getElementById('dashActivityClient');if(d&&d.value!==cid){d.value=cid;renderActivityFields();}actRenderPicker();} function actRenderPicker(){const wrap=document.getElementById('actPicker');if(!wrap)return;const cur=document.getElementById('actClient')?.value||'';const list=(typeof stripClients!=='undefined'&&stripClients.length)?stripClients:Object.entries(CLIENT_NAMES).filter(([id])=>!STAFF_IDS.includes(id)).map(([id,name])=>({id,name,photo:''}));wrap.innerHTML=list.map(c=>`<button type="button" onclick="actSetClient('${c.id}')" style="flex:0 0 auto;width:52px;background:none;border:none;padding:0;cursor:pointer;font-family:Georgia,serif;opacity:${!cur||cur===c.id?'1':'0.45'};"><div style="width:42px;height:42px;margin:0 auto;border-radius:50%;overflow:hidden;border:2px solid ${cur===c.id?'#1A1A1A':'#D4A574'};background:#EEE9E1;display:flex;align-items:center;justify-content:center;">${c.photo?`<img src="https://drive.google.com/thumbnail?id=${c.photo}&sz=w80" alt="" style="width:100%;height:100%;object-fit:cover;">`:`<span style="font-size:1rem;color:#1A1A1A;">${(c.name||c.id).charAt(0).toUpperCase()}</span>`}</div><div style="font-size:0.6rem;color:#1A1A1A;margin-top:0.2rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${(c.name||c.id).split(' ')[0]}</div></button>`).join('');} function actShowTab(t){actTab=t;['schedule','notify','log'].forEach(k=>{const p=document.getElementById('actPane_'+k);const b=document.getElementById('actTabBtn_'+k);if(p)p.style.display=k===t?'block':'none';if(b){b.style.background=k===t?'#1A1A1A':'transparent';b.style.color=k===t?'#D4A574':'#6b6b6b';}});} function buildActionsCard(){const schedSel=document.getElementById('calApptClient');const notifTitle=document.getElementById('notifTitle');const logSel=document.getElementById('dashActivityClient');if(!schedSel||!notifTitle||!logSel)return;const schedBox=schedSel.closest('.staff-section-box');const notifBox=notifTitle.closest('.staff-section-box');const logBox=logSel.closest('.staff-section-box');if(!document.getElementById('actCard')){const titles=[schedBox,notifBox,logBox].map(b=>b.previousElementSibling).filter(e=>e&&e.classList.contains('section-title'));const card=document.createElement('div');card.id='actCard';card.innerHTML=`<div class="section-title">ACTIONS</div><div style="margin:0 1rem 1rem;background:#FFFFFF;border:1px solid #E3DED4;"><div style="padding:0.8rem 1rem 0.2rem;"><label style="color:#999;font-size:0.68rem;letter-spacing:0.15em;">CLIENT</label><div id="actPicker" style="display:flex;gap:0.6rem;overflow-x:auto;padding:0.5rem 0;scrollbar-width:none;"></div><select id="actClient" onchange="actSetClient(this.value)" style="width:100%;background:#FAF8F5;border:1px solid #DDD5C7;color:#1A1A1A;padding:0.6rem;font-family:Georgia,serif;font-size:0.82rem;"></select></div><div style="display:flex;border-top:1px solid #E3DED4;border-bottom:1px solid #E3DED4;margin-top:0.6rem;">${[['schedule','SCHEDULE'],['notify','NOTIFY'],['log','LOG TIME']].map(([k,l])=>`<button type="button" id="actTabBtn_${k}" onclick="actShowTab('${k}')" style="flex:1;border:none;padding:0.7rem 0.3rem;font-family:Georgia,serif;font-size:0.7rem;letter-spacing:0.12em;cursor:pointer;">${l}</button>`).join('')}</div><div id="actPane_schedule"></div><div id="actPane_notify"><label style="display:flex;align-items:center;gap:0.4rem;color:#6b6b6b;font-size:0.75rem;padding:0.8rem 1rem 0;"><input type="checkbox" id="actNotifyAll" onchange="actSetClient(document.getElementById('actClient').value)"> Send to all clients instead</label></div><div id="actPane_log"></div></div>`;schedBox.parentNode.insertBefore(card,titles[0]||schedBox);titles.forEach(t=>t.style.display='none');[schedBox,notifBox,logBox].forEach(b=>{b.style.margin='0';b.style.border='none';});document.getElementById('actPane_schedule').appendChild(schedBox);document.getElementById('actPane_notify').appendChild(notifBox);document.getElementById('actPane_log').appendChild(logBox);[schedSel,logSel,document.getElementById('notifTarget')].forEach(el=>{el.style.display='none';const lb=el.previousElementSibling;if(lb&&lb.tagName==='LABEL')lb.style.display='none';});const sw=document.getElementById('notifSpecificWrap');if(sw)sw.style.display='none';actShowTab('schedule');}const sel=document.getElementById('actClient');const keep=sel.value;sel.innerHTML='<option value="">Select client...</option>'+Object.entries(CLIENT_NAMES).filter(([id])=>!STAFF_IDS.includes(id)).map(([id,name])=>`<option value="${id}">${name}</option>`).join('');sel.value=keep;actRenderPicker();} function staffKanbanHtml(containerId,tasks){return KANBAN_COLUMNS.map(col=>{const list=tasks.filter(t=>t.status===col.status).sort((a,b)=>(parseAUDate(a.dueDate)||new Date(8.64e15))-(parseAUDate(b.dueDate)||new Date(8.64e15)));const shown=col.status==='Done'?list.slice(-5):list;return `<div class="kanban-col"><div class="kanban-col-header" style="background:${col.color};">${col.status} &middot; ${list.length}</div><div class="kanban-col-body" data-status="${col.status}" id="${containerId}-${col.status.replace(' ','')}">${shown.map(t=>{const late=t.status!=='Done'&&t.status!=='Skip'&&parseAUDate(t.dueDate)&&parseAUDate(t.dueDate)<new Date(new Date().setHours(0,0,0,0));return `<div class="kanban-card" data-task-id="${t.taskId}" onclick="openClientTasks('${t.clientId}')" style="border-left-color:${col.color};"><div style="display:flex;align-items:center;gap:0.35rem;margin-bottom:0.3rem;">${calAvatar(t.clientId,22)}<span style="font-size:0.62rem;color:#8a8a8a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${((clientPhotoMap[t.clientId]&&clientPhotoMap[t.clientId].name)||CLIENT_NAMES[t.clientId]||t.clientId).split(' ')[0]}</span></div><div class="kanban-card-title">${t.title}</div>${t.dueDate?`<div class="kanban-card-due" style="${late?'color:#C62828;font-weight:bold;':''}">&#128197; ${t.dueDate}${late?' &middot; overdue':''}</div>`:''}</div>`;}).join('')}</div></div>`;}).join('');} function renderStaffKanban(){[['staffKanbanPal','PAL'],['staffKanbanClient','Client']].forEach(([id,who])=>{const el=document.getElementById(id);if(!el)return;const tasks=staffTasksCache.filter(t=>t.assignedTo===who);el.innerHTML=staffKanbanHtml(id,tasks);if(typeof Sortable!=='undefined')KANBAN_COLUMNS.forEach(col=>{const c=document.getElementById(`${id}-${col.status.replace(' ','')}`);if(c)new Sortable(c,{group:id,animation:150,onEnd:evt=>{const tid=evt.item.dataset.taskId;const st=evt.to.dataset.status;const t=staffTasksCache.find(x=>x.taskId===tid);if(t&&t.status!==st){t.status=st;updateTaskStatusOnly(tid,st);renderStaffKanban();}}});});});} async function loadStaffKanban(){const a=document.getElementById('staffKanbanPal');if(!a)return;try{const res=await fetch(`${API_URL}&gid=${TASKS_GID}&t=${Date.now()}`);const text=await res.text();const json=JSON.parse(text.substring(47).slice(0,-2));let rows=(json.table.rows||[]).filter(r=>(r.c[0]?.v||'').toString()&&(r.c[1]?.v||'').toString().trim());if(STAFF_PERMS.allowedClients!=='ALL'){const al=STAFF_PERMS.allowedClients.split(',').map(s=>s.trim());rows=rows.filter(r=>al.includes((r.c[1]?.v||'').toString().trim()));}staffTasksCache=rows.map(r=>({taskId:(r.c[0]?.v||'').toString(),clientId:(r.c[1]?.v||'').toString().trim(),title:(r.c[2]?.v||'').toString(),status:(r.c[4]?.v||'To Do').toString(),dueDate:(r.c[6]?.f||r.c[6]?.v||'').toString(),assignedTo:(r.c[10]?.v||'Client').toString().trim()})).filter(t=>t.title&&!STAFF_IDS.includes(t.clientId));renderStaffKanban();}catch(e){a.innerHTML='<div class="empty-state">Could not load tasks.</div>';}} function openClientTasks(cid){goToStaffTab('staffClients');showClientDetail(cid,CLIENT_NAMES[cid]||cid,(clientPhotoMap[cid]||{}).photo||'');const tab=document.querySelector('.staff-sub-tab[onclick*="detailTasks"]');showSubTab('detailTasks',tab);} function reorderStaffDashboard(){const grid=document.querySelector('#tabStaffDashboard .staff-kpi-grid');if(!grid)return;const g=id=>document.getElementById(id);const prev=el=>el?el.previousElementSibling:null;const cal=g('calGrid');const groups=[[prev(g('staffUnreadList')),g('staffUnreadList')],[g('staffReqTitle'),g('staffRequestsList')],[g('staffCalTitle'),prev(cal),cal,g('calDayDetail')],[prev(g('staffKanbanPal')),g('staffKanbanPal'),prev(g('staffKanbanClient')),g('staffKanbanClient')],[g('actCard')]];let anchor=grid;groups.forEach(list=>list.forEach(el=>{if(el&&el!==anchor){anchor.after(el);anchor=el;}}));} async function loadTeamStrip(){const el=document.getElementById('staffTeamStrip');if(!el)return;ensureStripStyle();try{const rows=await fetchSheet('Clients');const me=sessionStorage.getItem('clientId');const team=rows.map(r=>({id:(r.c[0]?.v||'').toString().trim(),name:(r.c[1]?.v||'').toString().trim(),photo:(r.c[11]?.v||'').toString().trim()})).filter(t=>STAFF_IDS.includes(t.id));el.innerHTML=team.map(t=>`<div class="cs-item" style="cursor:default;width:76px;"><div class="cs-wrap"><div class="cs-avatar" style="border-color:${t.id===me?'#1A1A1A':'#D4A574'};">${t.photo?`<img src="https://drive.google.com/thumbnail?id=${t.photo}&sz=w120" alt="" loading="lazy">`:`<span>${(t.name||t.id).charAt(0).toUpperCase()}</span>`}</div></div><div class="cs-name">${(t.name||t.id).split(' ')[0]}${t.id===me?' (you)':''}</div><div style="color:#B8875A;font-size:0.58rem;letter-spacing:0.06em;">${TEAM_ROLES[t.id]||'Team Member'}</div></div>`).join('');}catch(e){}} function msgParseDate(cell){if(!cell)return null;const v=cell.v;if(typeof v==='string'){const m=v.match(/^Date[(](\d+),(\d+),(\d+)(?:,(\d+),(\d+)(?:,(\d+))?)?/);if(m)return new Date(+m[1],+m[2],+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0));const a=v.match(/^(\d{1,2})[/](\d{1,2})[/](\d{4})(?:[ ]+(\d{1,2}):(\d{2})(?:[ ]*(AM|PM))?)?/i);if(a){let h=+(a[4]||0);if(a[6]&&a[6].toUpperCase()==='PM'&&h<12)h+=12;if(a[6]&&a[6].toUpperCase()==='AM'&&h===12)h=0;return new Date(+a[3],+a[2]-1,+a[1],h,+(a[5]||0));}}return null;} function msgFmt(cell){const d=msgParseDate(cell);if(!d)return (cell&&(cell.f||cell.v)||'').toString();const today=new Date();const same=d.toDateString()===today.toDateString();const t=d.toLocaleTimeString('en-AU',{hour:'numeric',minute:'2-digit'});return same?'Today '+t:formatDateOnly(d)+' '+t;} async function renderMsgList(elId,clientId,isStaff,force){const el=document.getElementById(elId);if(!el||!clientId)return;try{const rows=await fetchSheet('Messages');const msgs=rows.filter(r=>(r.c[0]?.v||'').toString().trim()===clientId);const sig=msgs.map(r=>(r.c[2]?.v||'')+'|'+(r.c[4]?.v||'')).join('~');if(!force&&msgSig[elId]===sig)return;msgSig[elId]=sig;if(!force&&msgs.some(r=>{const f=(r.c[1]?.v||'').toString();const fp=f==='PAL'||f==='Staff';return (isStaff?!fp:fp)&&!r.c[4]?.v;}))postNoWait({action:'markRead',clientId,reader:isStaff?'PAL':'Client'});if(!msgs.length){el.innerHTML=`<div class="empty-state">${isStaff?'No messages yet.':'No messages yet. Say hello!'}</div>`;return;}const atBottom=el.scrollHeight-el.scrollTop-el.clientHeight<80;el.innerHTML=msgs.map(r=>{const from=(r.c[1]?.v||'').toString();const text=(r.c[2]?.v||'').toString();const fromPal=from==='PAL'||from==='Staff';const mine=isStaff?fromPal:!fromPal;const readAt=wsClean(r.c[4]?.f||r.c[4]?.v);const receipt=mine?(readAt?`<span style="color:${fromPal?'#2196F3':'#D4A574'};margin-left:0.4rem;" title="Read ${readAt}">&#10003;&#10003; Read</span>`:`<span style="opacity:0.7;margin-left:0.4rem;">&#10003; Sent</span>`):'';return `<div class="msg-bubble ${fromPal?'msg-pal':'msg-client'}">${isStaff?`<div class="msg-sender">${from}</div>`:''}<div class="msg-text">${linkify(text)}</div><div class="msg-time">${msgFmt(r.c[3])}${receipt}</div></div>`;}).join('');if(force||atBottom)el.scrollTop=el.scrollHeight;}catch(e){if(force)el.innerHTML='<div class="empty-state">Could not load messages.</div>';}} function staffAllowed(){return (typeof STAFF_PERMS==='object'&&STAFF_PERMS.allowedClients&&STAFF_PERMS.allowedClients!=='ALL')?STAFF_PERMS.allowedClients.split(',').map(s=>s.trim()).filter(Boolean):null;} async function computeScopedKpis(){const al=staffAllowed();if(!al)return;const today=new Date();today.setHours(0,0,0,0);const skip=['realizada','no show','cancelled','done'];kpiOverride.kpiAppointments=String(calAllAppts.filter(a=>{const d=parseAUDate(a.Date||'');return d&&d>=today&&!skip.includes((a.Status||'').toString().trim().toLowerCase());}).length);applyKpiOverride();try{let total=0;for(const cid of al){const res=await fetch(`${SCRIPT_URL}?action=getTimeLog&clientId=${encodeURIComponent(cid)}&t=${Date.now()}`);const json=await res.json();total+=(json.data||[]).reduce((t,l)=>t+(parseFloat(l['Hours'])||0),0);}kpiOverride.kpiHours=decimalToHHMM(total);applyKpiOverride();}catch(e){}} async function clLoad(){try{const [tpl,logs]=await Promise.all([fetchSheet('Checklist Template'),fetchSheet('Checklist Log')]);clTemplate=tpl.map(r=>({t:wsClean(r.c[0]?.v),client:wsClean(r.c[1]?.v)})).filter(x=>x.t&&x.t!=='Item');logs.forEach(r=>{const id=wsClean(r.c[0]?.v);if(!id||id==='JobID')return;const st=clState[id];if(st&&st.dirtyAt&&Date.now()-st.dirtyAt<90000)return;try{clState[id]={items:JSON.parse(wsClean(r.c[3]?.v)||'[]'),logged:true,loggedAt:0,clientId:wsClean(r.c[1]?.v)};}catch(e){}});}catch(e){if(!clTemplate)clTemplate=[];}} function clGet(jobId,clientId){if(!clState[jobId]){const items=(clTemplate||[]).filter(x=>!x.client||x.client===clientId).map(x=>({t:x.t,s:'todo',n:''}));clState[jobId]={items,logged:false,loggedAt:0,clientId};}return clState[jobId];} function clCounts(jobId,clientId){const st=clGet(jobId,clientId);const c={todo:0,done:0,skip:0,total:st.items.length};st.items.forEach(i=>c[i.s]++);return c;} function clButton(jobId,clientId,label){clJobs[jobId]={clientId,label};if(!clTemplate||!clGet(jobId,clientId).items.length)return '';const c=clCounts(jobId,clientId);const full=c.todo===0;return `<button class="btn btn-sm" style="width:auto;margin:0.3rem 0.3rem 0 0;background:${full?'#4CAF50':'#FAF8F5'};color:${full?'#fff':'#1A1A1A'};border:1px solid ${full?'#4CAF50':'#DDD5C7'};" onclick="openChecklist('${jobId}')">&#9745; CHECKLIST ${c.done+c.skip}/${c.total}</button>`;} function clSave(jobId){const st=clState[jobId];if(!st)return;st.dirtyAt=Date.now();clearTimeout(clSaveTimer);clSaveTimer=setTimeout(()=>clFlush(jobId),1200);} function clFlush(jobId){const st=clState[jobId];if(!st)return;const data=JSON.stringify(st.items);const staff=sessionStorage.getItem('clientId')||'';if(!st.logged){st.logged=true;st.loggedAt=Date.now();postNoWait({sheet:'Checklist Log',row:[jobId,st.clientId||'',staff,data,formatDateTimeStamp()]});return;}if(Date.now()-st.loggedAt<6000){setTimeout(()=>clFlush(jobId),6000);return;}postNoWait({action:'updateRow',sheet:'Checklist Log',idField:'JobID',id:jobId,updates:{Items:data,StaffID:staff,UpdatedAt:formatDateTimeStamp()}});} function clMove(idx,to){const st=clState[clOpenJob];if(!st||!st.items[idx])return;const it=st.items[idx];if(to==='skip'&&it.s!=='skip'){const n=prompt('Reason for skipping (optional):','');if(n===null){clRender();return;}it.n=n.trim();}if(to!=='skip')it.n='';it.s=to;clSave(clOpenJob);clRender();clRefreshCards();} function clTap(idx){const st=clState[clOpenJob];if(!st)return;const it=st.items[idx];clMove(idx,it.s==='todo'?'done':'todo');} function clRefreshCards(){if(typeof renderStaffRequestsFromCache==='function')renderStaffRequestsFromCache();if(typeof renderCalDayDetail==='function')renderCalDayDetail();} function clRender(){const box=document.getElementById('clBoard');if(!box||!clOpenJob)return;const st=clState[clOpenJob];const job=clJobs[clOpenJob]||{};const c=clCounts(clOpenJob,job.clientId);document.getElementById('clHead').innerHTML=`<div style="display:flex;align-items:center;gap:0.6rem;">${calAvatar(job.clientId,36)}<div><div style="font-size:0.9rem;color:#1A1A1A;">${CLIENT_NAMES[job.clientId]||job.clientId||''}</div><div style="font-size:0.72rem;color:#8a8a8a;">${job.label||''}</div></div></div><div style="font-size:0.75rem;color:#1A1A1A;margin-top:0.6rem;">${c.done} done &middot; ${c.skip} skipped &middot; ${c.todo} to do</div><div style="background:#E3DED4;height:6px;border-radius:4px;margin-top:0.3rem;"><div style="background:#4CAF50;height:6px;border-radius:4px;width:${c.total?Math.round((c.done+c.skip)/c.total*100):0}%;"></div></div>`;const cols=[['todo','To Do','#FF4444'],['done','Done','#4CAF50'],['skip','Skip','#9C27B0']];box.innerHTML=cols.map(([k,l,col])=>`<div style="flex:1;min-width:0;background:#FFFFFF;border:1px solid #E3DED4;display:flex;flex-direction:column;"><div style="background:${col};color:#fff;font-size:0.65rem;font-weight:bold;letter-spacing:0.08em;text-align:center;padding:0.45rem;">${l} &middot; ${c[k]}</div><div class="cl-col" data-s="${k}" style="flex:1;min-height:120px;padding:0.35rem;display:flex;flex-direction:column;gap:0.35rem;">${st.items.map((it,i)=>it.s!==k?'':`<div data-i="${i}" onclick="clTap(${i})" style="background:#FAF8F5;border:1px solid #E3DED4;border-left:3px solid ${col};padding:0.45rem 0.5rem;font-size:0.72rem;line-height:1.35;color:#1A1A1A;cursor:grab;${k==='done'?'text-decoration:line-through;color:#8a8a8a;':''}">${it.t}${it.n?`<div style="font-size:0.62rem;color:#9C27B0;margin-top:0.2rem;font-style:italic;">${it.n}</div>`:''}</div>`).join('')}</div></div>`).join('');if(typeof Sortable!=='undefined')box.querySelectorAll('.cl-col').forEach(el=>new Sortable(el,{group:'clBoard',animation:150,onEnd:evt=>{const i=+evt.item.dataset.i;const to=evt.to.dataset.s;if(to!==evt.from.dataset.s)clMove(i,to);else clRender();}}));} async function openChecklist(jobId){clOpenJob=jobId;let m=document.getElementById('clModal');if(!m){m=document.createElement('div');m.id='clModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:600;display:flex;align-items:flex-end;justify-content:center;';m.innerHTML='<div style="background:#FAF8F5;width:100%;max-width:720px;max-height:92dvh;overflow-y:auto;padding:1rem;border-radius:6px 6px 0 0;position:relative;font-family:Georgia,serif;"><button onclick="closeChecklist()" style="position:absolute;top:0.7rem;right:0.8rem;background:transparent;border:none;font-size:1.2rem;color:#999;cursor:pointer;">&#10005;</button><div style="color:#1A1A1A;font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.7rem;">CHECKLIST</div><div id="clHead"></div><div style="font-size:0.65rem;color:#999;margin:0.6rem 0 0.4rem;">Tap an item to mark it done. Drag it to Skip if it could not be done.</div><div id="clBoard" style="display:flex;gap:0.4rem;"></div><button class="btn" style="margin-top:0.8rem;" onclick="closeChecklist()">SAVE &amp; CLOSE</button></div>';m.addEventListener('click',e=>{if(e.target===m)closeChecklist();});document.body.appendChild(m);}m.style.display='flex';if(!clTemplate)await clLoad();const job=clJobs[jobId]||{};clGet(jobId,job.clientId);clRender();} function closeChecklist(){const m=document.getElementById('clModal');if(m)m.style.display='none';if(clOpenJob&&clState[clOpenJob]&&clState[clOpenJob].dirtyAt){clearTimeout(clSaveTimer);clFlush(clOpenJob);}clOpenJob=null;clRefreshCards();} function clBlocks(jobId,clientId){if(!staffAllowed()||!clTemplate)return false;const c=clCounts(jobId,clientId);if(c.total&&c.todo>0){alert(c.todo+' checklist item'+(c.todo===1?' is':'s are')+' still To Do. Move them to Done or Skip before finishing.');clJobs[jobId]=clJobs[jobId]||{clientId,label:''};openChecklist(jobId);return true;}return false;} function clApplies(text){return /airbnb/i.test(text||'');} function workAppendSession(s){workLocal[s.id]=s;upsertWorkCache(s);postNoWait({sheet:WS_SHEET,row:[s.id,s.jobType,s.jobId,s.clientId,s.mode,"'"+s.start,'','',s.startLoc||'','',s.notes||'',s.source||'App',s.staff||'']});workSetJobStatus(s.jobType,s.jobId,'In Progress');} function staffFirst(id){return ((CLIENT_NAMES[id]||id||'Team').toString().split(' ')[0]);} function workWhoHtml(jobId){const ss=workSessionsCache.filter(s=>s.jobId===jobId&&s.staff);if(!ss.length)return '';const by={};ss.forEach(s=>{by[s.staff]=(by[s.staff]||0)+workSessionMs(s);});const live=ss.filter(s=>!s.end).map(s=>staffFirst(s.staff));return `<div style="font-size:0.7rem;color:#8a8a8a;margin-top:0.35rem;">&#128101; Worked by: ${Object.entries(by).map(([k,ms])=>`<span style="color:#1A1A1A;">${staffFirst(k)}</span> ${fmtDur(ms)}`).join(' &middot; ')}${live.length?` <span style="color:#2E7D32;">(now: ${live.join(', ')})</span>`:''}</div>`;} function authStart(u,token){sessionStorage.setItem('palToken',token);sessionStorage.setItem('clientId',u.id);sessionStorage.setItem('clientName',u.name);sessionStorage.setItem('bonus',u.bonus);sessionStorage.setItem('discount',u.discount);sessionStorage.setItem('profilePhoto',u.profilePhoto);sessionStorage.setItem('startDate',u.startDate);if(STAFF_IDS.includes(u.id))showStaffDashboard(u.id,u.name);else showDashboard(u.id,u.name);} async function authRequest(body,fallbackError){const errorEl=document.getElementById('loginError');const loadEl=document.getElementById('loginLoading');errorEl.textContent='';loadEl.textContent=body.action==='googleLogin'?'Verifying with Google...':'Verifying...';try{const res=await postToScript(body);const json=await res.json();loadEl.textContent='';if(json.success&&json.token&&json.user)authStart(json.user,json.token);else errorEl.textContent=json.error||fallbackError;}catch(e){loadEl.textContent='';errorEl.textContent='Connection error. Please try again.';}}function palClear(){Object.keys(palReadCache).forEach(k=>delete palReadCache[k]);Object.keys(palGetCache).forEach(k=>delete palGetCache[k]);}function palIsRead(body){try{const b=typeof body==='string'?JSON.parse(body):null;if(!b)return false;const a=String(b.action||'');if(a==='read'||a==='supplyList'||a==='refInfo'||a==='linenList'||a.indexOf('get')===0)return true;if(a==='supplyAct'&&b.act==='maintScan'){const RV=['get','list','summary','me','invList','preview'];const ks=Object.keys(b).filter(k=>['action','act','token','clientId','cid','id','month','staffId'].indexOf(k)<0);return ks.some(k=>RV.indexOf(b[k])>=0)&&!ks.some(k=>['text','row','updates','item','data','photo','b64','note','comment'].indexOf(k)>=0);}return false;}catch(e){return false;}}function palGetCached(url,opts){let key=url;try{const x=new URL(url);x.searchParams.delete('t');key=x.toString();}catch(e){}const c=palGetCache[key];if(!c||Date.now()-c.t>15000){const p=_palFetch(url,opts).then(r=>r.text());palGetCache[key]={t:Date.now(),p};p.catch(()=>{delete palGetCache[key];});}return palGetCache[key].p.then(t=>new Response(t,{status:200,headers:{'Content-Type':'application/json'}}));} function palTok(){return sessionStorage.getItem('palToken')||'';} function palExpired(){if(palExpiredShown||!sessionStorage.getItem('clientId'))return;palExpiredShown=true;logout();const el=document.getElementById('loginError');if(el)el.textContent='Your session has expired. Please log in again.';setTimeout(()=>{palExpiredShown=false;},3000);} function palGvizResponse(rows){const body='/*O_o*/'+String.fromCharCode(10)+'google.visualization.Query.setResponse('+JSON.stringify({table:{rows}})+');';return {ok:true,status:200,text:async()=>body,json:async()=>({table:{rows}})};} async function palProxyRead(u){const q=new URL(u).searchParams;const sheet=q.get('sheet');const gid=q.get('gid');const key=sheet?'s:'+sheet:'g:'+gid;const c=palReadCache[key];if(!c||Date.now()-c.t>15000){const p=_palFetch(SCRIPT_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action:'read',sheet:sheet||'',gid:gid||'',token:palTok()})}).then(r=>r.json());palReadCache[key]={t:Date.now(),p};p.catch(()=>{delete palReadCache[key];});}let json;try{json=await palReadCache[key].p;}catch(e){delete palReadCache[key];throw e;}if(json&&json.auth===false){delete palReadCache[key];palExpired();return palGvizResponse([]);}return palGvizResponse((json&&json.success&&json.rows)||[]);} function apRecent(t){const d=parseAUDate(t.dueDate||'');if(!d)return true;const lim=new Date();lim.setHours(0,0,0,0);lim.setDate(lim.getDate()-AP_DAYS);return d>=lim;} function apToggle(key){apShowAll[key]=!apShowAll[key];if(key==='staff')renderStaffKanban();else if(kanbanTasksCache)loadActionPlan(sessionStorage.getItem('clientId'));} function apMoreLink(key,hidden){const el=document.getElementById(key==='staff'?'staffKanbanClient':'kanbanPalBoard');if(!el)return;const old=document.getElementById('apMore_'+key);if(old)old.remove();if(!hidden&&!apShowAll[key])return;const a=document.createElement('div');a.id='apMore_'+key;a.style.cssText='padding:0.3rem 1rem 0.8rem;font-size:0.72rem;';a.innerHTML=`<button class="about-link-btn" onclick="apToggle('${key}')">${apShowAll[key]?'SHOW LAST 30 DAYS ONLY':'SHOW '+hidden+' OLDER TASK'+(hidden===1?'':'S')}</button>`;el.after(a);} function reqModeSetup(){const loc=document.getElementById('requestLocation');if(!loc||document.getElementById('requestMode'))return;const box=loc.parentElement;const lab=box.previousElementSibling;const wrap=document.createElement('div');wrap.innerHTML='<label>HOW SHOULD THIS SERVICE BE DONE? *</label><select id="requestMode" onchange="reqModeToggle()"><option value="On-site">In person (at a location)</option><option value="Online">Online / remote</option></select>';lab.before(...wrap.childNodes);reqModeToggle();} function reqModeToggle(){const m=document.getElementById('requestMode');const loc=document.getElementById('requestLocation');if(!m||!loc)return;const box=loc.parentElement;const lab=box.previousElementSibling;const online=m.value==='Online';box.style.display=online?'none':'flex';if(lab)lab.style.display=online?'none':'';const le=document.getElementById('locError');if(le)le.textContent='';} function dashMoney(n){return '$'+(Math.round(n*100)/100).toFixed(2);} function dashNum(id){const el=document.getElementById(id);return el?parseFloat((el.textContent||'').replace(/[^0-9.-]/g,''))||0:0;} function dashSet(id,v){const el=document.getElementById(id);if(el)el.textContent=v;} function fbLoad(){if(!fbP){fbP=(async()=>{try{const rows=await fetchSheet('Feedback');fbCache=rows.map(r=>({id:wsClean(r.c[0]?.v),clientId:wsClean(r.c[1]?.v),job:wsClean(r.c[2]?.v),rating:r.c[3]?.v,comment:wsClean(r.c[4]?.v),date:wsClean(r.c[5]?.f||r.c[5]?.v),by:wsClean(r.c[6]?.v)})).filter(f=>f.id&&f.clientId);}catch(e){}fbLocal.forEach(l=>{if(!fbCache.some(f=>f.id===l.id))fbCache.push(l);});return fbCache;})().finally(()=>{setTimeout(()=>{fbP=null;},1500);});}return fbP;} function fbEsc(s){return (s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;');} function fbIsReply(f){return String(f.rating).toUpperCase()==='REPLY';} function fbFor(job){const list=fbCache.filter(f=>f.job===job);return {review:list.find(f=>!fbIsReply(f)),replies:list.filter(fbIsReply)};} function fbStars(n){n=Math.max(0,Math.min(5,parseInt(n)||0));return `<span style="color:#D4A574;letter-spacing:0.1em;">${'&#9733;'.repeat(n)}</span><span style="color:#DDD5C7;letter-spacing:0.1em;">${'&#9733;'.repeat(5-n)}</span>`;} function fbReviewHtml(rv,replies){return `<div style="margin-top:0.5rem;padding:0.6rem 0.7rem;background:#FAF8F5;border:1px solid #E3DED4;"><div style="font-size:0.9rem;">${fbStars(rv.rating)}</div>${rv.comment?`<div style="font-size:0.78rem;color:#1A1A1A;margin-top:0.25rem;white-space:pre-wrap;">${fbEsc(rv.comment)}</div>`:''}${replies.map(r=>`<div style="margin-top:0.45rem;padding-left:0.6rem;border-left:2px solid #D4A574;font-size:0.75rem;color:#6b6b6b;"><span style="color:#1A1A1A;font-size:0.65rem;letter-spacing:0.12em;">PAL REPLY</span><div style="white-space:pre-wrap;">${fbEsc(r.comment)}</div></div>`).join('')}</div>`;} function fbClientBlock(job,status){if(!job)return '';const x=fbFor(job);if(x.review)return fbReviewHtml(x.review,x.replies);if(!['Done','Completed','Realizada'].includes(status))return '';const p=fbPicked[job]||0;return `<div style="margin-top:0.6rem;padding:0.7rem;border:1px solid #D4A574;background:#FFFFFF;"><div style="font-size:0.68rem;letter-spacing:0.15em;color:#1A1A1A;">HOW WAS THIS SERVICE?</div><div style="margin:0.3rem 0;">${[1,2,3,4,5].map(n=>`<button type="button" onclick="fbPick('${job}',${n})" style="background:none;border:none;font-size:1.5rem;cursor:pointer;padding:0 0.1rem;color:${n<=p?'#D4A574':'#DDD5C7'};">&#9733;</button>`).join('')}</div><textarea id="fbc_${job}" placeholder="Tell us more (optional)" style="width:100%;min-height:55px;background:#FAF8F5;border:1px solid #DDD5C7;padding:0.5rem;font-family:Georgia,serif;font-size:0.78rem;"></textarea><button class="btn btn-sm" style="margin-top:0.4rem;" onclick="fbSubmit('${job}')">SEND REVIEW</button><div class="error" id="fbe_${job}"></div></div>`;} function fbRerenderClient(){const cid=sessionStorage.getItem('clientId');if(document.getElementById('tabRequests')?.classList.contains('active'))loadRequestHistory(cid);if(document.getElementById('servicesList'))renderClientServicesBlock(cid);loadFeedbackHistory(cid);} function fbPick(job,n){fbPicked[job]=n;const ta=document.getElementById('fbc_'+job);const keep=ta?ta.value:'';document.querySelectorAll(`button[onclick^="fbPick('${job}'"]`).forEach((b,i)=>{b.style.color=i<n?'#D4A574':'#DDD5C7';});if(ta)ta.value=keep;} function fbSubmit(job){const n=fbPicked[job]||0;if(!n){const e=document.getElementById('fbe_'+job);if(e)e.textContent='Please choose a rating.';return;}const cid=sessionStorage.getItem('clientId');const comment=(document.getElementById('fbc_'+job)?.value||'').trim();const f={id:'F'+Date.now(),clientId:cid,job,rating:n,comment,date:formatDateTimeStamp(),by:''};fbLocal.push(f);fbCache.push(f);postNoWait({sheet:'Feedback',row:[f.id,cid,job,n,comment,f.date]});fbRerenderClient();} function fbReply(id){const rv=fbCache.find(f=>f.id===id);if(!rv)return;const text=(prompt('Your reply to this review:','')||'').trim();if(!text)return;const me=sessionStorage.getItem('clientId')||'';const r={id:'F'+Date.now(),clientId:rv.clientId,job:rv.job,rating:'REPLY',comment:text,date:formatDateTimeStamp(),by:me};fbLocal.push(r);fbCache.push(r);postNoWait({sheet:'Feedback',row:[r.id,rv.clientId,rv.job,'REPLY',text,r.date,me]});postNoWait({action:'sendNotification',target:'specific',clientId:rv.clientId,title:'PAL replied to your review',message:'Thank you for your feedback. See our reply in your portal.'});renderStaffReviews();} function fbLabel(job){if(fbLabels[job])return fbLabels[job];const j=(typeof staffReqCache==='object'&&staffReqCache[job])||null;if(j)return j.label;const s=(typeof clientServices!=='undefined'?clientServices:[]).find(x=>x.id===job);return s?s.name:(job||'Service');} function renderStaffReviews(){const card=document.getElementById('actCard');const tab=document.getElementById('tabStaffDashboard');if(!tab)return;let sec=document.getElementById('staffReviews');if(!sec){sec=document.createElement('div');sec.id='staffReviews';}if(card)card.before(sec);else tab.appendChild(sec);const lim=new Date();lim.setDate(lim.getDate()-30);const list=fbCache.filter(f=>!fbIsReply(f)&&(staffAllowed()?staffAllowed().includes(f.clientId):true)).filter(f=>{const d=parseAUDate((f.date||'').split(' ')[0]);return !d||d>=lim||!fbFor(f.job).replies.length;}).slice().reverse();const avg=list.length?(list.reduce((t,f)=>t+(parseInt(f.rating)||0),0)/list.length).toFixed(1):'';sec.innerHTML=`<div class="section-title">REVIEWS${avg?` <span style="color:#D4A574;font-size:0.7rem;letter-spacing:0.05em;">&#9733; ${avg} &middot; ${list.length}</span>`:''}</div>`+(list.length?list.map(f=>{const x=fbFor(f.job);return `<div style="margin:0 1rem 0.7rem;padding:0.8rem;background:#FFFFFF;border:1px solid #E3DED4;"><div style="display:flex;align-items:center;gap:0.6rem;">${calAvatar(f.clientId,34)}<div style="min-width:0;"><div style="font-size:0.85rem;color:#1A1A1A;">${fbEsc((CLIENT_NAMES[f.clientId]||f.clientId))}</div><div style="font-size:0.7rem;color:#8a8a8a;">${fbEsc(fbLabel(f.job))}${f.date?' &middot; '+fbEsc(f.date.split(' ')[0]):''}</div></div></div>${fbReviewHtml(f,x.replies)}<button class="btn btn-sm" style="width:auto;margin-top:0.5rem;" onclick="fbReply('${f.id}')">${x.replies.length?'REPLY AGAIN':'REPLY'}</button></div>`;}).join(''):'<div class="empty-state">No reviews yet.</div>');} function staffEsc(s){return (s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');} function staffModal(html){let m=document.getElementById('staffModal');if(!m){m=document.createElement('div');m.id='staffModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:650;display:flex;align-items:flex-end;justify-content:center;';m.addEventListener('click',e=>{if(e.target===m)m.style.display='none';});document.body.appendChild(m);}m.innerHTML=`<div style="background:#FAF8F5;width:100%;max-width:560px;max-height:92dvh;overflow-y:auto;padding:1.1rem;border-radius:6px 6px 0 0;position:relative;font-family:Georgia,serif;color:#1A1A1A;"><button onclick="document.getElementById('staffModal').style.display='none'" style="position:absolute;top:0.7rem;right:0.8rem;background:transparent;border:none;font-size:1.2rem;color:#999;cursor:pointer;">&#10005;</button>${html}</div>`;m.style.display='flex';} async function inviteStaff(){staffModal('<div style="font-size:0.75rem;letter-spacing:0.2em;">INVITE STAFF</div><div class="empty-state">Creating invite link...</div>');try{const res=await postToScript({action:'createInvite'});const j=await res.json();if(!j.success)throw new Error(j.error);const link=location.origin+location.pathname+'?invite='+j.code;const msg='Hi! You have been invited to join the PAL team. Create your account here: '+link;staffModal(`<div style="font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.6rem;">INVITE STAFF</div><div style="font-size:0.8rem;color:#6b6b6b;margin-bottom:0.6rem;">Send this link to the new staff member. It can be used once and expires in 7 days.</div><input id="inviteLinkBox" readonly value="${staffEsc(link)}" style="width:100%;padding:0.6rem;border:1px solid #DDD5C7;background:#FFFFFF;font-size:0.75rem;"><button class="btn" style="margin-top:0.6rem;" onclick="navigator.clipboard&&navigator.clipboard.writeText(document.getElementById('inviteLinkBox').value);this.textContent='COPIED'">COPY LINK</button><a class="btn" style="display:block;text-align:center;text-decoration:none;margin-top:0.5rem;" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">SEND BY WHATSAPP</a>`);}catch(e){staffModal('<div class="error">Could not create the invite. Please try again.</div>');}} async function openStaffPanel(id){const t=teamInfo[id];if(!t)return;if(!staffCatalogNames.length){try{const rows=await fetchSheet('Catalog');staffCatalogNames=[...new Set(rows.map(r=>wsClean(r.c[1]?.v)).filter(x=>x&&x!=='Service'))];}catch(e){}}const allowed=(t.allowed||'').toUpperCase()==='ALL'?Object.keys(CLIENT_NAMES):(t.allowed||'').split(',').map(s=>s.trim()).filter(Boolean);const svcs=(t.services||'').split(',').map(s=>s.trim()).filter(Boolean);const clients=Object.entries(CLIENT_NAMES).filter(([k])=>String(k).indexOf('STAFF')!==0);const box=(name,val,checked,label)=>`<label style="display:flex;align-items:center;gap:0.5rem;font-size:0.8rem;padding:0.3rem 0;"><input type="checkbox" name="${name}" value="${staffEsc(val)}" ${checked?'checked':''}> ${staffEsc(label)}</label>`;staffModal(`<div style="display:flex;align-items:center;gap:0.8rem;margin-bottom:0.8rem;">${t.photo?`<img src="https://drive.google.com/thumbnail?id=${t.photo}&sz=w160" style="width:58px;height:58px;border-radius:50%;object-fit:cover;border:2px solid #D4A574;">`:`<div style="width:58px;height:58px;border-radius:50%;background:#EEE9E1;display:flex;align-items:center;justify-content:center;font-size:1.4rem;border:2px solid #D4A574;">${staffEsc(t.name.charAt(0))}</div>`}<div><div style="font-size:1rem;">${staffEsc(t.name)}</div><div style="font-size:0.7rem;color:${t.status==='Pending'?'#E8A000':t.status==='Inactive'?'#999':'#2E7D32'};letter-spacing:0.1em;">${t.status.toUpperCase()}</div></div></div><div style="font-size:0.78rem;line-height:1.7;color:#6b6b6b;">${t.email?'&#9993; '+staffEsc(t.email)+'<br>':''}${t.phone?'&#9742; '+staffEsc(t.phone)+'<br>':''}${t.abn?'ABN '+staffEsc(t.abn)+'<br>':''}${t.joined?'Joined '+staffEsc(t.joined):''}</div>${t.bio?`<div style="font-size:0.8rem;margin:0.6rem 0;padding:0.6rem;background:#FFFFFF;border:1px solid #E3DED4;white-space:pre-wrap;">${staffEsc(t.bio)}</div>`:''}<div style="font-size:0.68rem;letter-spacing:0.15em;margin-top:0.9rem;">CLIENTS THIS PERSON CAN SEE</div>${clients.map(([k,v])=>box('spClient',k,allowed.includes(k),v)).join('')}<div style="font-size:0.68rem;letter-spacing:0.15em;margin-top:0.9rem;">SERVICES (leave all unticked for every service)</div>${staffCatalogNames.map(s=>box('spSvc',s,svcs.includes(s),s)).join('')}<div class="error" id="spError"></div><button class="btn" style="margin-top:0.8rem;" onclick="saveStaffAccess('${id}')">${t.status==='Pending'?'APPROVE &amp; SAVE ACCESS':'SAVE ACCESS'}</button>${t.status!=='Pending'?`<button class="btn" style="margin-top:0.5rem;background:${t.status==='Inactive'?'#2E7D32':'#C62828'};color:#fff;" onclick="setStaffStatus('${id}','${t.status==='Inactive'?'Active':'Inactive'}')">${t.status==='Inactive'?'REACTIVATE':'DEACTIVATE'}</button>`:''}`);} async function saveStaffAccess(id){const cs=[...document.querySelectorAll('input[name="spClient"]:checked')].map(x=>x.value);const ss=[...document.querySelectorAll('input[name="spSvc"]:checked')].map(x=>x.value);const err=document.getElementById('spError');if(!cs.length){err.textContent='Please tick at least one client.';return;}err.textContent='Saving...';try{const res=await postToScript({action:'approveStaff',staffId:id,allowedClients:cs.join(','),allowedServices:ss.join(',')});const j=await res.json();if(!j.success)throw new Error(j.error);document.getElementById('staffModal').style.display='none';loadTeamStrip();}catch(e){err.textContent='Could not save. Please try again.';}} async function setStaffStatus(id,status){if(!confirm(status==='Inactive'?'Deactivate this staff member? They will lose access immediately.':'Reactivate this staff member?'))return;try{const res=await postToScript({action:'setStaffStatus',staffId:id,status});const j=await res.json();if(!j.success)throw new Error(j.error);document.getElementById('staffModal').style.display='none';loadTeamStrip();}catch(e){alert('Could not update. Please try again.');}} function staffJoinScreen(code){const ls=document.getElementById('loginScreen');if(!ls)return;[...ls.children].forEach(c=>c.style.display='none');const f=document.createElement('div');f.id='staffJoinBox';f.className='login-box';f.style.maxWidth='420px';const fld=(id,label,type,ph)=>`<label style="display:block;font-size:0.65rem;letter-spacing:0.15em;color:#8a8a8a;margin:0.6rem 0 0.25rem;text-align:left;">${label}</label><input id="${id}" type="${type}" placeholder="${ph}" style="margin-bottom:0;">`;f.innerHTML=`<h2>JOIN THE PAL TEAM</h2><div style="font-size:0.78rem;color:#6b6b6b;margin-bottom:0.6rem;line-height:1.6;">Create your staff account. PAL will review it and give you access to your services.</div>${fld('sjName','FULL NAME *','text','Your full name')}${fld('sjEmail','EMAIL *','email','you@email.com')}${fld('sjPhone','PHONE *','tel','04xx xxx xxx')}${fld('sjPass','CREATE A PASSWORD * (8+ characters)','password','')}${fld('sjPass2','CONFIRM PASSWORD *','password','')}<label style="display:block;font-size:0.65rem;letter-spacing:0.15em;color:#8a8a8a;margin:0.6rem 0 0.25rem;text-align:left;">SHORT BIO</label><textarea id="sjBio" placeholder="A few words about you and your experience" style="width:100%;min-height:70px;background:#FAF8F5;border:1px solid #DDD5C7;padding:0.6rem;font-family:Georgia,serif;font-size:0.85rem;"></textarea>${fld('sjAbn','ABN (OPTIONAL)','text','')}<button class="btn" style="margin-top:1rem;" onclick="staffJoinSubmit('${code}')">CREATE MY ACCOUNT</button><div class="error" id="sjError"></div><div style="margin-top:0.8rem;font-size:0.72rem;"><a href="${location.pathname}" style="color:#8a8a8a;">Already have an account? Log in</a></div>`;ls.appendChild(f);ls.style.display='flex';} async function staffJoinSubmit(code){const v=id=>(document.getElementById(id)?.value||'').trim();const err=document.getElementById('sjError');if(!v('sjName')||!v('sjEmail')||!v('sjPhone')){err.textContent='Please fill in your name, email and phone.';return;}if(v('sjPass').length<8){err.textContent='Your password must have at least 8 characters.';return;}if(v('sjPass')!==v('sjPass2')){err.textContent='The passwords do not match.';return;}err.textContent='Creating your account...';try{const res=await postToScript({action:'registerStaff',invite:code,name:v('sjName'),email:v('sjEmail').toLowerCase(),phone:v('sjPhone'),password:v('sjPass'),bio:v('sjBio'),abn:v('sjAbn')});const j=await res.json();if(!j.success){err.textContent=j.error||'Could not create the account.';return;}err.textContent='';history.replaceState(null,'',location.pathname);const box=document.getElementById('staffJoinBox');if(box)box.remove();[...document.getElementById('loginScreen').children].forEach(c=>c.style.display='');authStart(j.user,j.token);}catch(e){err.textContent='Connection error. Please try again.';}} function meId(){return sessionStorage.getItem('clientId')||'';} function isAdminUser(){return STAFF_PERMS&&STAFF_PERMS.allowedClients==='ALL';} function assigneeName(id){if(!id)return '';const t=(typeof teamInfo==='object'&&teamInfo[id])||staffPub[id];return ((t&&t.name)||CLIENT_NAMES[id]||id).split(' ')[0];} function assignCandidates(clientId,label){const list=[{id:'STAFF001',name:assigneeName('STAFF001')||'Pamela'}];Object.values(typeof teamInfo==='object'?teamInfo:{}).forEach(t=>{if(t.id==='STAFF001'||t.status!=='Active')return;const all=(t.allowed||'').toUpperCase()==='ALL';const al=(t.allowed||'').split(',').map(s=>s.trim());if(!all&&!al.includes(clientId))return;const sv=(t.services||'').split(',').map(s=>s.trim()).filter(Boolean);const x=(label||'').toLowerCase();if(sv.length&&!sv.some(s=>{s=s.toLowerCase();return x.includes(s)||x.includes(s.split(/\s+/)[0]);}))return;list.push({id:t.id,name:t.name});});return list;} function assignNotify(j,val){if(val&&val!==meId())postNoWait({action:'sendNotification',target:'specific',clientId:val,title:'New job assigned to you',message:j.label+' for '+(CLIENT_NAMES[j.clientId]||j.clientId)+(j.when?' on '+j.when:'')+(j.where?' at '+j.where:'')+'. Open the PAL app for details.'});} function assignJob(id,val){const j=staffReqCache[id];if(!j||!val)return;assignPending[id]=val;if(reqStatusOf(id,j.status)!=='New'){postNoWait({action:'updateRow',sheet:'Requests',idField:'RequestID',id,updates:{AssignedTo:val}});postNoWait({action:'updateRow',sheet:'Schedule',idField:'ApptID',id,updates:{AssignedTo:val}});j.row.c[9]={v:val};assignNotify(j,val);renderStaffRequestsFromCache();}} function reportsHtml(jobId){const me=meId();const list=fbReports.filter(f=>f.job===jobId&&(isAdminUser()||f.by===me));const mine=list.some(f=>f.by===me);const started=workState(jobId).sessions.length>0;let h=list.map(f=>`<div style="margin-top:0.45rem;padding:0.5rem 0.6rem;background:#F4F1EC;border-left:3px solid #9C27B0;font-size:0.74rem;"><span style="font-size:0.62rem;letter-spacing:0.12em;color:#6b6b6b;">SERVICE REPORT &middot; ${staffEsc(assigneeName(f.by)||f.by)}</span><div>${fbStars(f.rating)}</div>${f.comment?`<div style="white-space:pre-wrap;color:#1A1A1A;">${staffEsc(f.comment)}</div>`:''}</div>`).join('');if(!mine&&started&&me.indexOf('STAFF')===0&&me!=='STAFF001')h+=`<button class="btn btn-sm" style="width:auto;margin:0.4rem 0.3rem 0 0;background:#9C27B0;color:#fff;" onclick="openReport('${jobId}')">SERVICE REPORT</button>`;return h;} function openReport(jobId,clientId,label){const j=(staffReqCache&&staffReqCache[jobId])||{};clientId=clientId||j.clientId||'';label=label||j.label||'Service';repPick=0;staffModal(`<div style="font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.3rem;">SERVICE REPORT</div><div style="font-size:0.78rem;color:#6b6b6b;margin-bottom:0.6rem;">${staffEsc(label)} &middot; ${staffEsc(CLIENT_NAMES[clientId]||clientId)}<br>Only PAL sees this report.</div><div style="font-size:0.68rem;letter-spacing:0.12em;">HOW DID THE SERVICE GO?</div><div id="repStars">${[1,2,3,4,5].map(n=>`<button type="button" onclick="repSet(${n})" style="background:none;border:none;font-size:1.6rem;cursor:pointer;color:#DDD5C7;padding:0 0.1rem;">&#9733;</button>`).join('')}</div><textarea id="repText" placeholder="Anything PAL should know? (supplies, access, issues, notes)" style="width:100%;min-height:80px;background:#FFFFFF;border:1px solid #DDD5C7;padding:0.6rem;font-family:Georgia,serif;font-size:0.82rem;margin-top:0.4rem;"></textarea><div class="error" id="repErr"></div><button class="btn" style="margin-top:0.6rem;" onclick="sendReport('${jobId}','${clientId}')">SEND REPORT</button>`);} function repSet(n){repPick=n;document.querySelectorAll('#repStars button').forEach((b,i)=>{b.style.color=i<n?'#D4A574':'#DDD5C7';});} function sendReport(jobId,clientId){if(!repPick){document.getElementById('repErr').textContent='Please choose a rating.';return;}const text=(document.getElementById('repText').value||'').trim();const f={id:'F'+Date.now(),clientId,job:jobId,rating:repPick,comment:text,date:formatDateTimeStamp(),by:meId()};fbReportsLocal.push(f);fbReports.push(f);postNoWait({sheet:'Feedback',row:[f.id,clientId,jobId,repPick,text,f.date,f.by,'StaffReport']});document.getElementById('staffModal').style.display='none';clRefreshCards();} function loadStaffPub(){if(!staffPubP){staffPubP=fetchSheet('Clients').then(rows=>{rows.forEach(r=>{const id=wsClean(r.c[0]?.v);if(id.indexOf('STAFF')===0)staffPub[id]={name:wsClean(r.c[1]?.v)||id,photo:wsClean(r.c[11]?.v)};});}).catch(()=>{}).finally(()=>{setTimeout(()=>{staffPubP=null;},5000);});}return staffPubP;} function proLine(id){if(!id)return '';const s=staffPub[id]||{name:id,photo:''};return `<div style="display:flex;align-items:center;gap:0.5rem;margin-top:0.45rem;font-size:0.74rem;color:#6b6b6b;"><span style="width:26px;height:26px;border-radius:50%;overflow:hidden;background:#EEE9E1;border:1.5px solid #D4A574;display:inline-flex;align-items:center;justify-content:center;font-size:0.75rem;color:#1A1A1A;">${s.photo?`<img src="https://drive.google.com/thumbnail?id=${s.photo}&sz=w60" style="width:100%;height:100%;object-fit:cover;">`:staffEsc((s.name||'P').charAt(0))}</span>Your PAL professional: <b style="color:#1A1A1A;">${staffEsc((s.name||'').split(' ')[0])}</b></div>`;} async function renderMyStaffProfile(){const me=meId();const tab=document.getElementById('tabStaffProfile');if(!tab||me==='STAFF001'||me.indexOf('STAFF')!==0)return;const box=tab.querySelector('.staff-profile-box');if(!box)return;box.querySelectorAll('div').forEach(d=>{if(d.textContent.trim()==='STAFF001')d.textContent=me;});[...tab.children].forEach(c=>{if(c!==box&&c.id!=='myStaffProfile'&&!(c.classList.contains('section-title')&&c.nextElementSibling===box))c.style.display='none';});let el=document.getElementById('myStaffProfile');if(!el){el=document.createElement('div');el.id='myStaffProfile';tab.appendChild(el);}el.innerHTML='<div class="empty-state">Loading...</div>';try{const [st,cl]=await Promise.all([fetchSheet('Staff'),fetchSheet('Clients'),loadWorkSessions(),fbLoad()]);const sr=st.find(r=>wsClean(r.c[0]?.v)===me);const cr=cl.find(r=>wsClean(r.c[0]?.v)===me);const v=(r,i)=>r?wsClean(r.c[i]?.f||r.c[i]?.v):'';let reqRows=[];try{reqRows=await fetchSheet('Requests');}catch(e){}reqRows.forEach(r=>{const id=wsClean(r.c[0]?.v);if(id)fbLabels[id]=reqLabel(wsClean(r.c[2]?.v));});const myWs=workSessionsCache.filter(s=>s.staff===me);const myJobs=new Set(myWs.map(s=>s.jobId));reqRows.forEach(r=>{if(wsClean(r.c[9]?.v)===me)myJobs.add(wsClean(r.c[0]?.v));});const now=new Date();const inMo=s=>{const d=new Date(s.start);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();};const moMs=myWs.filter(inMo).reduce((t,s)=>t+workSessionMs(s),0);const allMs=myWs.reduce((t,s)=>t+workSessionMs(s),0);const moJobs=new Set(myWs.filter(inMo).map(s=>s.jobId)).size;const reviews=fbCache.filter(f=>!fbIsReply(f)&&myJobs.has(f.job));const avg=reviews.length?(reviews.reduce((t,f)=>t+(parseInt(f.rating)||0),0)/reviews.length).toFixed(1):'';const inp=(id,label,val,ta)=>`<label style="display:block;font-size:0.65rem;letter-spacing:0.15em;color:#999;margin:0.7rem 0 0.25rem;">${label}</label>${ta?`<textarea id="${id}" style="width:100%;min-height:70px;background:#FAF8F5;border:1px solid #DDD5C7;padding:0.6rem;font-family:Georgia,serif;font-size:0.82rem;">${staffEsc(val)}</textarea>`:`<input id="${id}" value="${staffEsc(val)}" style="width:100%;background:#FAF8F5;border:1px solid #DDD5C7;padding:0.6rem;font-family:Georgia,serif;font-size:0.82rem;">`}`;const card=(label,val)=>`<div class="card"><div class="card-label">${label}</div><div class="card-value">${val}</div></div>`;el.innerHTML=`<div class="section-title">MY DETAILS</div><div style="margin:0 1rem 1rem;background:#FFFFFF;border:1px solid #E3DED4;padding:1rem;"><div style="font-size:0.78rem;color:#6b6b6b;line-height:1.8;">${v(cr,2)?'&#9993; '+staffEsc(v(cr,2))+'<br>':''}${v(sr,10)?'Team member since '+staffEsc(v(sr,10)):''}</div>${inp('mpPhone','PHONE',v(cr,3).replace(/^'/,''))}${inp('mpBio','SHORT BIO',v(sr,8),true)}${inp('mpAbn','ABN',v(sr,9))}<button class="btn" style="margin-top:0.8rem;" onclick="saveMyStaffProfile()">SAVE MY DETAILS</button><div class="success-msg" id="mpMsg"></div></div><div class="section-title">MY WORK</div><div class="summary-grid" style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;margin:0 1rem 1rem;">${card('HOURS THIS MONTH',fmtDur(moMs))}${card('SERVICES THIS MONTH',moJobs)}${card('TOTAL HOURS',fmtDur(allMs))}${card('MY RATING',avg?'&#9733; '+avg+' ('+reviews.length+')':'No reviews yet')}</div><div class="section-title">MY REVIEWS</div>${reviews.length?reviews.slice().reverse().map(f=>{const x=fbFor(f.job);return `<div style="margin:0 1rem 0.7rem;"><div style="font-size:0.75rem;color:#1A1A1A;">${staffEsc(fbLabel(f.job))} &middot; ${staffEsc(CLIENT_NAMES[f.clientId]||f.clientId)}</div>${fbReviewHtml(f,x.replies)}</div>`;}).join(''):'<div class="empty-state">Reviews from clients about your services will appear here.</div>'}`;}catch(e){el.innerHTML='<div class="empty-state">Could not load your profile.</div>';}} function saveMyStaffProfile(){const me=meId();const g=id=>(document.getElementById(id)?.value||'').trim();postNoWait({action:'updateRow',sheet:'Staff',idField:'StaffID',id:me,updates:{Bio:g('mpBio'),ABN:g('mpAbn')}});postNoWait({action:'updateRow',sheet:'Clients',idField:'Client ID',id:me,updates:{Phone:g('mpPhone')}});const m=document.getElementById('mpMsg');if(m){m.textContent='Saved!';setTimeout(()=>{m.textContent='';},2500);}} async function pastBuild(){if(!isAdminUser()||document.getElementById('actPane_past'))return;const bar=document.getElementById('actTabBtn_log');if(!bar)return;const b=bar.cloneNode(true);b.id='actTabBtn_past';b.textContent='PAST WORK';b.setAttribute('onclick',"actShowTab('past')");bar.after(b);const pane=document.createElement('div');pane.id='actPane_past';pane.style.display='none';pane.className='staff-section-box';pane.style.margin='0';pane.style.border='none';bar.parentElement.parentElement.appendChild(pane);let svcs=[];try{const rows=await fetchSheet('Catalog');svcs=[...new Set(rows.map(r=>wsClean(r.c[1]?.v)).filter(x=>x&&x!=='Service'))];}catch(e){}const team=[{id:'STAFF001',name:assigneeName('STAFF001')||'Pamela'}].concat(Object.values(typeof teamInfo==='object'?teamInfo:{}).filter(t=>t.id!=='STAFF001'&&t.status!=='Pending').map(t=>({id:t.id,name:t.name})));pane.innerHTML=`<div style="font-size:0.75rem;color:#6b6b6b;margin:0.4rem 0 0.2rem;line-height:1.5;">Add work that was already done (for the client selected above).</div><label>SERVICE</label><select id="pwSvc">${svcs.map(s=>`<option value="${staffEsc(s)}">${staffEsc(s)}</option>`).join('')}<option value="Other">Other</option></select><label>DATE</label><input type="date" id="pwDate"><div style="display:flex;gap:0.5rem;"><div style="flex:1;"><label>START</label><input type="time" id="pwStart"></div><div style="flex:1;"><label>END</label><input type="time" id="pwEnd"></div></div><div style="display:flex;gap:0.5rem;"><div style="flex:1;"><label>PAUSE FROM (OPTIONAL)</label><input type="time" id="pwPF"></div><div style="flex:1;"><label>PAUSE TO</label><input type="time" id="pwPT"></div></div><label>HOW</label><select id="pwMode"><option value="On-site">In person</option><option value="Online">Online / remote</option></select><label>LOCATION (OPTIONAL)</label><input type="text" id="pwLoc" placeholder="Address"><label>DONE BY</label><select id="pwBy">${team.map(t=>`<option value="${t.id}">${staffEsc(t.name)}</option>`).join('')}</select><label>NOTES</label><textarea id="pwNotes" placeholder="What was done"></textarea><label style="display:flex;align-items:center;gap:0.5rem;margin-top:0.6rem;"><input type="checkbox" id="pwPaid" onchange="document.getElementById('pwPayBox').style.display=this.checked?'block':'none'" style="width:auto;"> Already paid (with invoice)</label><div id="pwPayBox" style="display:none;"><label>AMOUNT (AUD)</label><input type="text" id="pwAmount" placeholder="e.g. 150"><label>PAID BY</label><select id="pwMethod"><option>Bank Transfer</option><option>PayID</option><option>Cash</option><option>Card</option><option>Payment Link</option></select><label>INVOICE NUMBER</label><input type="text" id="pwInv" placeholder="e.g. INV-0081"></div><div id="pwWho" style="margin-top:0.8rem;font-size:0.8rem;"></div><button class="btn" style="margin-top:0.5rem;" onclick="savePastWork()">SAVE PAST WORK</button><div class="success-msg" id="pwOk"></div><div class="error" id="pwErr"></div>`;} function savePastWork(){const g=id=>(document.getElementById(id)?.value||'').trim();const err=document.getElementById('pwErr');const ok=document.getElementById('pwOk');err.textContent='';ok.textContent='';const cid=g('actClient');if(!cid){err.textContent='Select the client at the top first.';return;}const d=g('pwDate'),s=g('pwStart'),e=g('pwEnd');if(!d||!s||!e){err.textContent='Please fill in the date, start and end time.';return;}const start=new Date(d+'T'+s),end=new Date(d+'T'+e);if(!(end>start)){err.textContent='The end time must be after the start time.';return;}if(end>new Date()){err.textContent='This is for work already done. Please choose a past date and time.';return;}const pf=g('pwPF'),pt=g('pwPT');let pF=null,pT=null;if(pf||pt){if(!pf||!pt){err.textContent='Please fill in both pause times, or leave both empty.';return;}pF=new Date(d+'T'+pf);pT=new Date(d+'T'+pt);if(!(pF>start&&pT>pF&&end>pT)){err.textContent='The pause must be between the start and end time.';return;}}const paid=document.getElementById('pwPaid').checked;const amount=g('pwAmount').replace('$','');if(paid&&!(parseFloat(amount)>0)){err.textContent='Please enter the amount paid.';return;}const inv=g('pwInv').toUpperCase().replace(/\s+/g,'');if(paid&&!/^INV-?\d+$/.test(inv)){err.textContent='Every real payment has an invoice. Enter the invoice number (e.g. INV-0081), or untick Already paid.';return;}const svc=g('pwSvc')||'Service';const mode=g('pwMode');const loc=mode==='Online'?'Online':g('pwLoc');const by=g('pwBy')||'STAFF001';const notes=g('pwNotes');const ts=Date.now();const job='R'+ts;const segs=pF?[[start,pF],[pT,end]]:[[start,end]];const hours=parseFloat((segs.reduce((x,q)=>x+(q[1]-q[0]),0)/3600000).toFixed(2));const dmy=d.split('-').reverse().join('/');const nl=String.fromCharCode(10);const catPillar=(catalogData.find(x=>x.service===svc)||{}).pillar;const label=svc+(catPillar?' ('+catPillar+')':'');const t=x=>x.toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'});const cn=(CLIENT_NAMES&&CLIENT_NAMES[cid])||cid;if(!confirm('Save past work for '+String(cn).toUpperCase()+'?'+nl+nl+svc+nl+dmy+', '+s+' to '+e+' ('+fmtDur(hours*3600000)+')'+nl+'Place: '+(loc||'-')+nl+(paid?'Paid $'+amount+' · '+inv:'Not paid'))){err.textContent='Not saved. Check the client at the top and try again.';return;}postNoWait({sheet:'Requests',row:[job,cid,'Service: '+label+nl+nl+(notes||'Past service added by PAL'),'Medium',formatDateTimeStamp(),'Done',dmy+' '+s,loc,mode,by]});postNoWait({sheet:'Schedule',row:[cid,dmy,s,svc,notes,loc,'Realizada','',job,mode,'',by]});segs.forEach((q,n)=>postNoWait({sheet:WS_SHEET,row:['WS'+(ts+n),'Request',job,cid,mode,"'"+q[0].toISOString(),"'"+q[1].toISOString(),parseFloat(((q[1]-q[0])/3600000).toFixed(2)),loc,'',svc,'Past entry',by]}));postNoWait({sheet:'Time Log',row:['L'+ts,cid,dmy,mode==='On-site'?'On-site Service':'Online Service',hours,'Job '+job,svc,t(start),t(end),'']});if(paid)postNoWait({sheet:'Payment Requests',row:['PR'+ts,cid,'PAL',amount,'Payment: '+svc,g('pwMethod'),'Paid',dmy+' 12:00 PM','',dmy+' 12:00 PM',job,'Payment','',inv,(Math.round(parseFloat(amount)/11*100)/100).toFixed(2),'0']});ok.textContent='Saved! '+fmtDur(hours*3600000)+' for '+(CLIENT_NAMES[cid]||cid)+' on '+dmy+(paid?' · paid $'+amount:'');['pwDate','pwStart','pwEnd','pwPF','pwPT','pwLoc','pwNotes','pwAmount','pwInv'].forEach(id=>{const x=document.getElementById(id);if(x)x.value='';});document.getElementById('pwPaid').checked=false;document.getElementById('pwPayBox').style.display='none';} async function calFixOpen(i){const a=calDayCache[i];const box=document.getElementById('calFix_'+i);if(!a||!box)return;box.innerHTML='<div class="empty-state">Loading...</div>';const j=calJobOf(a);const day=parseAUDate(a.Date||'');let logs=[];try{const r=await fetch(`${SCRIPT_URL}?action=getTimeLog&clientId=${encodeURIComponent(j.clientId)}&t=${Date.now()}`);logs=((await r.json()).data||[]);}catch(e){}calFixLogs=logs;const keys=logs.length?Object.keys(logs[0]):[];const hk=keys.find(k=>/^hours?$/i.test(k))||keys.find(k=>/hour/i.test(k))||'Hours';const others=logs.map((l,n)=>({l,n})).filter(({l})=>{const d=parseAUDate(Object.values(l).find(v=>/^\d{1,2}\/\d{1,2}\/\d{4}/.test(String(v)))||'');return day&&d&&d.toDateString()===day.toDateString()&&!Object.values(l).some(v=>String(v)==='Job '+j.jobId)&&parseFloat(l[hk])>0;});const w=workState(j.jobId);const s0=w.sessions[0];const tm=x=>{const d=new Date(x);return isNaN(d)?'':String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};const st=s0?tm(s0.start):String(a.Time||'').slice(0,5);const en=s0&&s0.end?tm(w.sessions[w.sessions.length-1].end):'';const pd=payCache.find(p=>p.job===j.jobId&&p.status!=='Rejected');box.innerHTML=`<div style="background:#FAF8F5;border:1px solid #E3DED4;padding:0.7rem;margin-top:0.5rem;"><div style="font-size:0.72rem;color:#6b6b6b;margin-bottom:0.3rem;">Now saved: ${fmtDur(w.ms)}${w.sessions.length?' ('+w.sessions.map((x,n)=>(n?'checked in again ':'check in ')+tm(x.start)+(x.end?' to '+tm(x.end):' (still open)')).join(', ')+')':''}. Enter the correct time. If you paused, fill in the pause too:</div><div style="display:flex;gap:0.5rem;"><div style="flex:1;"><label>START</label><input type="time" id="cfS" value="${st}"></div><div style="flex:1;"><label>END</label><input type="time" id="cfE" value="${en}"></div></div><div style="display:flex;gap:0.5rem;"><div style="flex:1;"><label>PAUSE FROM (OPTIONAL)</label><input type="time" id="cfPF" value="${w.sessions.length>1&&w.sessions[0].end?tm(w.sessions[0].end):''}"></div><div style="flex:1;"><label>PAUSE TO</label><input type="time" id="cfPT" value="${w.sessions.length>1?tm(w.sessions[1].start):''}"></div></div>${others.length?`<div style="font-size:0.72rem;color:#6b6b6b;margin-top:0.5rem;">Other hours logged for this client on this day. Tick to remove a duplicate:</div>`+others.map(({l,n})=>`<label style="display:flex;gap:0.4rem;align-items:center;font-size:0.78rem;"><input type="checkbox" class="cfDup" value="${n}" style="width:auto;"> ${staffEsc(String(l.Type||l.Project||'Log'))} &middot; ${decimalToHHMM(parseFloat(l[hk]))}h ${staffEsc(String(l.Notes||''))}</label>`).join(''):''}<label style="display:flex;align-items:center;gap:0.5rem;margin-top:0.6rem;"><input type="checkbox" id="cfPaid" ${pd&&pd.status==='Paid'?'checked':''} style="width:auto;"> Already paid</label><label>AMOUNT (AUD)</label><input type="text" id="cfAmt" value="${pd?pd.amount:''}" placeholder="e.g. 150"><label>PAID BY</label><select id="cfMet">${['Bank Transfer','PayID','Cash','Card','Payment Link'].map(m=>`<option ${pd&&pd.method===m?'selected':''}>${m}</option>`).join('')}</select><button class="btn" style="margin-top:0.7rem;" onclick="calFixSave(${i})">SAVE CORRECTION</button><div class="error" id="cfErr"></div></div>`;} function calFixSave(i){const a=calDayCache[i];if(!a)return;const j=calJobOf(a);const err=document.getElementById('cfErr');if(!err)return;const g=id=>(document.getElementById(id)?.value||'').trim();const day=parseAUDate(a.Date||'');const s=g('cfS'),e=g('cfE');if(!day||!s||!e){err.textContent='Please fill in the start and end time.';return;}const mk=t=>{const d=new Date(day);const p=t.split(':');d.setHours(+p[0],+p[1],0,0);return d;};const start=mk(s),end=mk(e);if(!(end>start)){err.textContent='The end time must be after the start time.';return;}const paid=document.getElementById('cfPaid').checked;const amt=g('cfAmt').replace('$','');if(paid&&!(parseFloat(amt)>0)){err.textContent='Please enter the amount paid.';return;}const pf=g('cfPF'),pt=g('cfPT');let pF=null,pT=null;if(pf||pt){if(!pf||!pt){err.textContent='Please fill in both pause times, or leave both empty.';return;}pF=mk(pf);pT=mk(pt);if(!(pF>start&&pT>pF&&end>pT)){err.textContent='The pause must be between the start and end time.';return;}}const segs=pF?[[start,pF],[pT,end]]:[[start,end]];const hours=parseFloat((segs.reduce((x,q)=>x+(q[1]-q[0]),0)/3600000).toFixed(2));const ts=Date.now();const t=x=>x.toLocaleTimeString('en-AU',{hour:'2-digit',minute:'2-digit'});const dmy=formatDateOnly(day);const ws=workState(j.jobId).sessions;const sh=q=>parseFloat(((q[1]-q[0])/3600000).toFixed(2));ws.forEach((x,n)=>{const q=segs[n];const u=q?{start:q[0].toISOString(),end:q[1].toISOString(),hours:sh(q)}:{end:x.start,hours:0};const nx=Object.assign({},x,u,{_ts:ts});workLocal[x.id]=nx;upsertWorkCache(nx);postNoWait({action:'updateRow',sheet:WS_SHEET,idField:'SessionID',id:x.id,updates:q?{Start:"'"+u.start,End:"'"+u.end,Hours:u.hours}:{End:"'"+x.start,Hours:0}});});segs.forEach((q,n)=>{if(n<ws.length)return;const nx={id:'WS'+(ts+n),jobType:j.jobType,jobId:j.jobId,clientId:j.clientId,mode:j.mode,start:q[0].toISOString(),end:q[1].toISOString(),hours:sh(q),startLoc:'',endLoc:'',notes:j.label,source:'Correction',_ts:ts};workLocal[nx.id]=nx;upsertWorkCache(nx);postNoWait({sheet:WS_SHEET,row:[nx.id,j.jobType,j.jobId,j.clientId,j.mode,"'"+nx.start,"'"+nx.end,nx.hours,'','',j.label,'Correction','STAFF001']});});if(false){const nx={id:'WS'+ts,jobType:j.jobType,jobId:j.jobId,clientId:j.clientId,mode:j.mode,start:start.toISOString(),end:end.toISOString(),hours,startLoc:'',endLoc:'',notes:j.label,source:'Correction',_ts:ts};workLocal[nx.id]=nx;upsertWorkCache(nx);postNoWait({sheet:WS_SHEET,row:[nx.id,j.jobType,j.jobId,j.clientId,j.mode,"'"+nx.start,"'"+nx.end,hours,'','',j.label,'Correction','STAFF001']});}const logs=calFixLogs;const keys=logs.length?Object.keys(logs[0]):[];const idk=keys[0];const hk=keys.find(k=>/^hours?$/i.test(k))||keys.find(k=>/hour/i.test(k))||'Hours';const sk=keys.find(k=>/^start/i.test(k));const ek=keys.find(k=>/^end/i.test(k));const mine=logs.filter(l=>Object.values(l).some(v=>String(v)==='Job '+j.jobId));mine.forEach((l,n)=>{const up={};up[hk]=n===0?hours:0;if(n===0&&sk)up[sk]=t(start);if(n===0&&ek)up[ek]=t(end);postNoWait({action:'updateRow',sheet:'Time Log',idField:idk,id:l[idk],updates:up});});if(!mine.length)postNoWait({sheet:'Time Log',row:['L'+ts,j.clientId,dmy,j.mode==='On-site'?'On-site Service':'Online Service',hours,'Job '+j.jobId,j.label,t(start),t(end),'']});document.querySelectorAll('.cfDup:checked').forEach(c=>{const l=logs[+c.value];if(l&&idk){const up={};up[hk]=0;postNoWait({action:'updateRow',sheet:'Time Log',idField:idk,id:l[idk],updates:up});}});workSetJobStatus(j.jobType,j.jobId,'Done');a._localStatus=j.jobType==='Request'?'Done':'Realizada';a._localTs=ts;if(paid){const pd=payCache.find(p=>p.job===j.jobId&&p.status!=='Rejected');if(pd){const u=Object.assign({},pd,{status:'Paid',amount:amt,method:g('cfMet'),_ts:ts});payLocal[pd.id]=u;payCache[payCache.indexOf(pd)]=u;postNoWait({action:'updateRow',sheet:'Payment Requests',idField:'RequestID',id:pd.id,updates:{Status:'Paid',Amount:amt,Method:g('cfMet'),ResponseDate:dmy+' 12:00 PM'}});}else{const p={id:'PR'+ts,clientId:j.clientId,amount:amt,desc:'Payment: '+j.label,method:g('cfMet'),status:'Paid',response:'',job:j.jobId,kind:'Payment',_ts:ts};payLocal[p.id]=p;payCache.push(p);postNoWait({sheet:'Payment Requests',row:[p.id,j.clientId,'PAL',amt,p.desc,p.method,'Paid',dmy+' 12:00 PM','',dmy+' 12:00 PM',j.jobId,'Payment','']});}}renderCalDayDetail();const c=document.querySelectorAll('.cal-appt-card')[i];if(c)c.insertAdjacentHTML('beforeend','<div class="success-msg" style="display:block;">Corrected! '+fmtDur(hours*3600000)+(paid?' · paid $'+amt:'')+'</div>');} function ccalStaffAv(id,size){const s=staffPub[id]||{name:id||'P',photo:''};return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;overflow:hidden;background:#EEE9E1;border:1.5px solid #D4A574;flex-shrink:0;font-size:${Math.round(size*0.45)}px;color:#1A1A1A;">${s.photo?`<img src="https://drive.google.com/thumbnail?id=${s.photo}&sz=w80" alt="" style="width:100%;height:100%;object-fit:cover;">`:staffEsc((s.name||'P').charAt(0).toUpperCase())}</span>`;} function ccalWho(a){const k=Object.keys(a).find(x=>/assign/i.test(x));return wsClean(k?a[k]:'')||'STAFF001';} function ccalOk(a){return !['Cancelled','No Show'].includes(String(a.Status||'').trim());} function ccalSt(s){s=String(s||'').trim();return s==='Realizada'||s==='Done'?'Completed':s==='New'?'Requested':s;} function ccalMount(){if(document.getElementById('dashCalWrap'))return;const g=document.getElementById('clientCalGrid');const dash=document.getElementById('tabDashboard');if(!g||!dash)return;const hdr=g.previousElementSibling;const ttl=hdr&&hdr.previousElementSibling;const det=document.getElementById('clientCalDayDetail');const wrap=document.createElement('div');wrap.id='dashCalWrap';const t=document.createElement('div');t.className='section-title';t.textContent='YOUR CALENDAR';wrap.appendChild(t);[hdr,g,det].forEach(x=>{if(x)wrap.appendChild(x);});if(ttl&&ttl.classList.contains('section-title'))ttl.style.display='none';const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='ACCOUNT SUMMARY');dash.insertBefore(wrap,anchor||dash.children[1]||null);} function sortKeyDate(v){if(v==null)return 0;const s=String(v);let m=s.match(/Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+))?/);if(m)return new Date(+m[1],+m[2],+m[3],+(m[4]||0),+(m[5]||0)).getTime();m=s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?)?/);if(m){let hh=+(m[4]||0);if(m[6]&&/pm/i.test(m[6])&&hh<12)hh+=12;if(m[6]&&/am/i.test(m[6])&&hh===12)hh=0;return new Date(+m[3],+m[2]-1,+m[1],hh,+(m[5]||0)).getTime();}const t=new Date(s).getTime();return isNaN(t)?0:t;} function splitApptCard(a){const id=wsClean(a.ApptID);const st=wsClean(a.Status)||'Scheduled';const done=['Realizada','Done','Completed'].includes(st);if(id)fbLabels[id]=wsClean(a.Type)||'Service';let h=`<div class="request-history-item"><div class="request-history-top"><span class="task-status ${done?'task-status-done':'task-status-ongoing'}">${done?'Completed':staffEsc(st)}</span></div><div class="request-desc">${staffEsc(wsClean(a.Type)||'Service')}${a.Notes&&a.Notes!=='No'?'<br><span style="color:#6b6b6b;">'+linkify(staffEsc(String(a.Notes)))+'</span>':''}</div><div class="request-when">&#128197; ${staffEsc(wsClean(a.Date))} ${staffEsc(wsClean(a.Time))}</div>${a.Location&&a.Location!=='No'?`<div class="request-when">&#128205; ${staffEsc(String(a.Location))}</div>`:''}`;if(id)h+=clientWorkLine(id,done?'Done':st)+payLinesHtml(id,false)+fbClientBlock(id,done?'Done':st);return h+proLine(ccalWho(a))+'</div>';} async function splitJobs(clientId){const [rows,sr]=await Promise.all([fetchSheet('Requests'),fetch(`${SCRIPT_URL}?action=getSchedule&clientId=${encodeURIComponent(clientId)}&t=${Date.now()}`).then(r=>r.json()).catch(()=>({})),loadWorkSessions(),loadPayCache(),fbLoad(),loadStaffPub()]);const out=[];rows.filter(r=>wsClean(r.c[1]?.v)===clientId&&wsClean(r.c[0]?.v).startsWith('R')).forEach(r=>{const st=wsClean(r.c[5]?.v)||'New';if(st==='Cancelled')return;out.push({when:sortKeyDate(r.c[6]?.v)||sortKeyDate(r.c[4]?.v),done:st==='Done',card:()=>clientRequestCard(r)});});((sr&&sr.data)||[]).forEach(a=>{const id=wsClean(a.ApptID);const st=wsClean(a.Status);if(id.startsWith('R')||['Cancelled','No Show'].includes(st))return;out.push({when:sortKeyDate(wsClean(a.Date)+' '+wsClean(a.Time)),done:['Realizada','Done','Completed'].includes(st),card:()=>splitApptCard(a)});});return {up:out.filter(x=>!x.done).sort((a,b)=>a.when-b.when),past:out.filter(x=>x.done).sort((a,b)=>b.when-a.when)};} function splitHtml(j,limit){const sub=t=>`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;padding:0.9rem 1rem 0.2rem;">${t}</div>`;const part=(list,t,empty)=>sub(t)+(list.length?list.slice(0,limit||999).map(x=>x.card()).join(''):`<div class="empty-state">${empty}</div>`);return part(j.up,'UPCOMING SERVICES','No upcoming services.')+part(j.past,'PAST SERVICES','No past services yet.');} function stLoad(){if(!stP){stP=Promise.all([fetchSheet('Stock Template').catch(()=>[]),fetchSheet('Stock').catch(()=>[])]).then(([tpl,log])=>{stTpl=tpl.map(r=>({cat:wsClean(r.c[0]?.v),item:wsClean(r.c[1]?.v),client:wsClean(r.c[2]?.v)})).filter(x=>x.item&&x.item!=='Item');log.forEach(r=>{const cid=wsClean(r.c[0]?.v),it=wsClean(r.c[2]?.v);if(!cid||cid==='ClientID'||!it)return;const k=cid+'|'+it;const l=stCur[k];if(l&&l._local&&Date.now()-l._local<90000)return;stCur[k]={s:wsClean(r.c[3]?.v),d:wsClean(r.c[4]?.f||r.c[4]?.v),by:wsClean(r.c[5]?.v)};});}).catch(()=>{if(!stTpl)stTpl=[];}).finally(()=>setTimeout(()=>{stP=null;},5000));}return stP;} function stItems(cid){return (stTpl||[]).filter(x=>{const c=x.client.toUpperCase();return c==='ALL'||x.client.split(',').map(s=>s.trim()).includes(cid);});} function stState(cid,item){const s=(stCur[cid+'|'+item]||{}).s;return s==='Buy'?'Buy':s?'OK':'';} function stToBuy(cid){return stItems(cid).filter(x=>stState(cid,x.item)==='Buy');} function stButton(jobId,cid){if(!stTpl||!stItems(cid).length)return '';const n=stToBuy(cid).length;return `<button class="btn btn-sm" style="width:auto;margin:0.3rem 0.3rem 0 0;background:#FAF8F5;color:#1A1A1A;border:1px solid ${n?'#E8A000':'#DDD5C7'};" onclick="openStock('${cid}','${jobId}')">&#128722; STOCK${n?' &middot; '+n+' to buy':''}</button>`;} function stSet(cid,cat,item,s,cost){const me=meId()||'Client';stCur[cid+'|'+item]={s,d:formatDateTimeStamp(),by:me,_local:Date.now()};postNoWait({sheet:'Stock',row:[cid,cat,item,s,formatDateTimeStamp(),me,stOpen?stOpen.job:'',cost||'']});} async function openStock(cid,job){stOpen={cid,job:job&&job!=='STOCK'?job:''};let m=document.getElementById('stModal');if(!m){m=document.createElement('div');m.id='stModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:600;display:flex;align-items:flex-end;justify-content:center;';m.innerHTML='<div style="background:#FAF8F5;width:100%;max-width:720px;max-height:92dvh;overflow-y:auto;padding:1rem;border-radius:6px 6px 0 0;position:relative;font-family:Georgia,serif;"><button onclick="closeStock()" style="position:absolute;top:0.7rem;right:0.8rem;background:transparent;border:none;font-size:1.2rem;color:#999;cursor:pointer;">&#10005;</button><div style="color:#1A1A1A;font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.7rem;">STOCK</div><div id="stBody"></div><button class="btn" style="margin-top:0.8rem;" onclick="closeStock()">SAVE &amp; CLOSE</button></div>';m.addEventListener('click',e=>{if(e.target===m)closeStock();});document.body.appendChild(m);}m.style.display='flex';document.getElementById('stBody').innerHTML='<div class="empty-state">Loading...</div>';await stLoad();stRender();} function closeStock(){const m=document.getElementById('stModal');if(m)m.style.display='none';stOpen=null;stRefresh();} function stRender(){const b=document.getElementById('stBody');if(!b||!stOpen)return;const cid=stOpen.cid;const items=stItems(cid);const buy=stToBuy(cid);const pill=(on,bg)=>`border:1px solid ${on?bg:'#DDD5C7'};background:${on?bg:'#fff'};color:${on?'#fff':'#6b6b6b'};padding:0.25rem 0.6rem;font-size:0.68rem;letter-spacing:0.08em;cursor:pointer;font-family:Georgia,serif;`;const sub=t=>`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;margin:0.9rem 0 0.3rem;">${t}</div>`;let h=`<div style="display:flex;align-items:center;gap:0.6rem;">${calAvatar(cid,36)}<div style="font-size:0.9rem;color:#1A1A1A;">${staffEsc(CLIENT_NAMES[cid]||cid)}</div></div>`;h+=sub('SHOPPING LIST ('+buy.length+')');h+=buy.length?buy.map(x=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;padding:0.4rem 0;border-bottom:1px solid #EEE9E1;"><span style="font-size:0.82rem;">${staffEsc(x.item)} <span style="color:#999;font-size:0.68rem;">${staffEsc(x.cat)}</span></span><span style="white-space:nowrap;"><button type="button" style="${pill(true,'#4CAF50')}" onclick="stRestock(${items.indexOf(x)})">RESTOCKED &#10003;</button> <button type="button" style="${pill(false,'#999')}" onclick="this.textContent='STILL TO BUY'">NOT YET</button></span></div>`).join(''):'<div style="font-size:0.78rem;color:#2E7D32;">Nothing to buy. All good!</div>';const cats=[...new Set(items.map(x=>x.cat))];cats.forEach(c=>{h+=sub(staffEsc(c||'OTHER').toUpperCase());items.forEach((x,i)=>{if(x.cat!==c)return;const s=stState(cid,x.item);h+=`<div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;padding:0.35rem 0;border-bottom:1px solid #EEE9E1;"><span style="font-size:0.82rem;">${staffEsc(x.item)}</span><span style="white-space:nowrap;"><button type="button" style="${pill(s==='OK','#4CAF50')}" onclick="stTap(${i},'OK')">OK</button> <button type="button" style="${pill(s==='Buy','#E8A000')}" onclick="stTap(${i},'Buy')">BUY</button></span></div>`;});});b.innerHTML=h;} function stTap(i,s){if(!stOpen)return;const x=stItems(stOpen.cid)[i];if(!x||stState(stOpen.cid,x.item)===s)return;stSet(stOpen.cid,x.cat,x.item,s,'');stRender();} function stRestock(i){if(!stOpen)return;const cid=stOpen.cid;const x=stItems(cid)[i];if(!x)return;const cost=(prompt('Amount spent on '+x.item+' (optional, AUD):','')||'').replace('$','').trim();stSet(cid,x.cat,x.item,'Restocked',cost);if(isAdminUser()&&parseFloat(cost)>0&&confirm('Add $'+cost+' to '+(CLIENT_NAMES[cid]||cid)+"'s bill as a reimbursement?")){const p={id:'PR'+Date.now(),clientId:cid,amount:cost,desc:'Reimbursement: '+x.item,method:'Bank Transfer',status:'Requested',response:'',job:'',kind:'Reimbursement',_ts:Date.now()};payLocal[p.id]=p;payCache.push(p);postNoWait({sheet:'Payment Requests',row:[p.id,cid,'PAL',cost,p.desc,p.method,'Requested',formatDateTimeStamp(),'','','','Reimbursement','']});}stRender();} function stRefresh(){if(typeof renderStaffRequestsFromCache==='function')renderStaffRequestsFromCache();if(typeof renderCalDayDetail==='function')renderCalDayDetail();stDash();stClientBox();} async function stDash(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!meId().startsWith('STAFF'))return;await stLoad();let box=document.getElementById('stockDash');if(!box){box=document.createElement('div');box.id='stockDash';const a=document.getElementById('actCard');if(a)a.after(box);else tab.appendChild(box);}const cids=[...new Set((stTpl||[]).flatMap(x=>x.client.toUpperCase()==='ALL'?Object.keys(CLIENT_NAMES).filter(c=>!c.startsWith('STAFF')):x.client.split(',').map(s=>s.trim())))].filter(c=>c&&CLIENT_NAMES[c]);const al=staffAllowed();const list=al?cids.filter(c=>al.includes(c)):cids;if(!list.length){box.innerHTML='';return;}box.innerHTML='<div class="section-title">SHOPPING LIST</div>'+list.map(c=>{const b=stToBuy(c);return `<div onclick="openStock('${c}','STOCK')" style="display:flex;align-items:center;gap:0.7rem;margin:0 1rem 0.5rem;padding:0.7rem;background:#fff;border:1px solid ${b.length?'#E8A000':'#E3DED4'};cursor:pointer;">${calAvatar(c,36)}<div style="flex:1;"><div style="font-size:0.85rem;">${staffEsc(CLIENT_NAMES[c]||c)}</div><div style="font-size:0.72rem;color:${b.length?'#8a6a3d':'#2E7D32'};">${b.length?b.length+' to buy: '+staffEsc(b.map(x=>x.item).join(', ')):'All stocked'}</div></div><span style="font-size:0.7rem;color:#999;">OPEN &#8250;</span></div>`;}).join('');} async function stClientBox(){const dash=document.getElementById('tabDashboard');const cid=meId();if(!dash||!cid||cid.startsWith('STAFF'))return;await stLoad();const items=stItems(cid);let box=document.getElementById('stockClient');if(!items.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='stockClient';const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');dash.insertBefore(box,anchor||null);}const buy=stToBuy(cid);const rec=items.filter(x=>((stCur[cid+'|'+x.item]||{}).s)==='Restocked').map(x=>({x,t:sortKeyDate((stCur[cid+'|'+x.item]||{}).d)})).sort((a,b)=>b.t-a.t).slice(0,6);box.innerHTML='<div class="section-title">YOUR SUPPLIES</div><div style="margin:0 1rem 1rem;padding:0.8rem;background:#fff;border:1px solid #E3DED4;font-size:0.8rem;line-height:1.7;">'+(buy.length?`<div style="color:#8a6a3d;"><b>To buy (${buy.length}):</b> ${staffEsc(buy.map(x=>x.item).join(', '))}</div>`:'<div style="color:#2E7D32;">All supplies stocked.</div>')+(rec.length?`<div style="color:#6b6b6b;margin-top:0.3rem;"><b>Recently restocked:</b> ${rec.map(r=>staffEsc(r.x.item)+' ('+staffEsc(((stCur[cid+'|'+r.x.item]||{}).d||'').split(' ')[0])+')').join(', ')}</div>`:'')+'</div>';} function stClientBought(name){const cid=meId();const x=stItems(cid).find(i=>i.item===name);if(!x||!confirm('Mark "'+x.item+'" as bought?'))return;stSet(cid,x.cat,x.item,'Restocked','');stClientBox();} function mtSvc(req,sch,cat){const hm=cat.filter(r=>/home/i.test(wsClean(r.c[0]?.v))).map(r=>wsClean(r.c[1]?.v).toLowerCase()).filter(Boolean);const add=(cid,txt)=>{cid=wsClean(cid);txt=String(txt||'').toLowerCase();if(!cid)return;if(txt.includes('airbnb')){mtHas.AIRBNB.add(cid);mtHas.HOME.add(cid);}if(txt.includes('home management')||hm.some(n=>n&&txt.includes(n)))mtHas.HOME.add(cid);};req.forEach(r=>{const st=wsClean(r.c[5]?.v);if(st!=='Cancelled')add(r.c[1]?.v,r.c[2]?.v);});sch.forEach(a=>{if(!['Cancelled','No Show'].includes(wsClean(a.Status)))add(a.ClientID,(a.Type||'')+' '+(a.Notes||''));});} function mtLoad(){if(!mtP){mtP=Promise.all([fetchSheet('Maintenance Template').catch(()=>[]),fetchSheet('Maintenance').catch(()=>[]),fetchSheet('Requests').catch(()=>[]),fetch(`${SCRIPT_URL}?action=getSchedule&t=${Date.now()}`).then(r=>r.json()).catch(()=>({})),fetchSheet('Catalog').catch(()=>[])]).then(([tpl,log,req,sch,cat])=>{mtSvc(req,(sch&&sch.data)||[],cat);mtTpl=tpl.map(r=>({cat:wsClean(r.c[0]?.v),item:wsClean(r.c[1]?.v),client:wsClean(r.c[2]?.v)})).filter(x=>x.item&&x.item!=='Item');log.forEach(r=>{const cid=wsClean(r.c[0]?.v),it=wsClean(r.c[2]?.v);if(!cid||cid==='ClientID'||!it)return;const k=cid+'|'+it;const l=mtCur[k];if(l&&l._local&&Date.now()-l._local<90000)return;mtCur[k]={s:wsClean(r.c[3]?.v),d:wsClean(r.c[4]?.f||r.c[4]?.v),by:wsClean(r.c[5]?.v),cost:wsClean(r.c[7]?.v),note:wsClean(r.c[8]?.v)};});}).catch(()=>{if(!mtTpl)mtTpl=[];}).finally(()=>setTimeout(()=>{mtP=null;},5000));}return mtP;} function mtItems(cid){return (mtTpl||[]).filter(x=>x.client.split(',').map(t=>t.trim()).some(t=>{const u=t.toUpperCase();return u==='ALL'||t===cid||(mtHas[u]&&mtHas[u].has(cid));}));} function mtState(cid,item){return (mtCur[cid+'|'+item]||{}).s||'';} function mtList(cid,s){return mtItems(cid).filter(x=>mtState(cid,x.item)===s);} function mtButton(jobId,cid){if(!mtTpl||!mtItems(cid).length)return '';const n=mtList(cid,'To Schedule').length;return `<button class="btn btn-sm" style="width:auto;margin:0.3rem 0.3rem 0 0;background:#FAF8F5;color:#1A1A1A;border:1px solid ${n?'#E8A000':'#DDD5C7'};" onclick="openMaint('${cid}','${jobId}')">&#128295; MAINTENANCE${n?' &middot; '+n+' to schedule':''}</button>`;} function mtSet(cid,cat,item,s,cost,note){const me=meId()||'Client';mtCur[cid+'|'+item]={s,d:formatDateTimeStamp(),by:me,cost:cost||'',note:note||'',_local:Date.now()};postNoWait({sheet:'Maintenance',row:[cid,cat,item,s,formatDateTimeStamp(),me,mtOpen?mtOpen.job:'',cost||'',note||'']});} async function openMaint(cid,job){mtOpen={cid,job:job&&job!=='MAINT'?job:''};let m=document.getElementById('mtModal');if(!m){m=document.createElement('div');m.id='mtModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:600;display:flex;align-items:flex-end;justify-content:center;';m.innerHTML='<div style="background:#FAF8F5;width:100%;max-width:720px;max-height:92dvh;overflow-y:auto;padding:1rem;border-radius:6px 6px 0 0;position:relative;font-family:Georgia,serif;"><button onclick="closeMaint()" style="position:absolute;top:0.7rem;right:0.8rem;background:transparent;border:none;font-size:1.2rem;color:#999;cursor:pointer;">&#10005;</button><div style="color:#1A1A1A;font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.7rem;">MAINTENANCE</div><div id="mtBody"></div><button class="btn" style="margin-top:0.8rem;" onclick="closeMaint()">SAVE &amp; CLOSE</button></div>';m.addEventListener('click',e=>{if(e.target===m)closeMaint();});document.body.appendChild(m);}m.style.display='flex';document.getElementById('mtBody').innerHTML='<div class="empty-state">Loading...</div>';await mtLoad();mtRender();} function closeMaint(){const m=document.getElementById('mtModal');if(m)m.style.display='none';mtOpen=null;mtRefresh();} function mtRender(){const b=document.getElementById('mtBody');if(!b||!mtOpen)return;const cid=mtOpen.cid;const items=mtItems(cid);const pill=(on,bg)=>`border:1px solid ${on?bg:'#DDD5C7'};background:${on?bg:'#fff'};color:${on?'#fff':'#6b6b6b'};padding:0.25rem 0.5rem;font-size:0.62rem;letter-spacing:0.06em;cursor:pointer;font-family:Georgia,serif;margin:0.15rem 0 0.15rem 0.25rem;`;const sub=t=>`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;margin:0.9rem 0 0.3rem;">${t}</div>`;const info=x=>{const c=mtCur[cid+'|'+x.item]||{};const bits=[c.note,c.s==='Done'&&c.cost?'$'+c.cost:'',c.d?c.d.split(' ')[0]:''].filter(Boolean);return bits.length?`<div style="font-size:0.7rem;color:#8a8a8a;margin-top:0.15rem;">${staffEsc(bits.join(' · '))}</div>`:'';};const row=(x,i)=>{const s=mtState(cid,x.item);return `<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.3rem;padding:0.45rem 0;border-bottom:1px solid #EEE9E1;"><div style="flex:1 1 180px;font-size:0.82rem;">${staffEsc(x.item)}${info(x)}</div><div style="text-align:right;">${Object.keys(MT_ST).map(k=>`<button type="button" style="${pill(s===k,MT_ST[k][1])}" onclick="mtTap(${i},'${k}')">${MT_ST[k][0]}</button>`).join('')}</div></div>`;};const todo=mtList(cid,'To Schedule'),bk=mtList(cid,'Booked');let h=`<div style="display:flex;align-items:center;gap:0.6rem;">${calAvatar(cid,36)}<div style="font-size:0.9rem;color:#1A1A1A;">${staffEsc(CLIENT_NAMES[cid]||cid)}</div></div>`;h+=sub('TO SCHEDULE ('+todo.length+')')+(todo.length?todo.map(x=>row(x,items.indexOf(x))).join(''):'<div style="font-size:0.78rem;color:#2E7D32;">Nothing to schedule.</div>');if(bk.length)h+=sub('BOOKED ('+bk.length+')')+bk.map(x=>row(x,items.indexOf(x))).join('');const cats=[...new Set(items.map(x=>x.cat))];cats.forEach(c=>{h+=sub(staffEsc(c||'OTHER').toUpperCase())+items.map((x,i)=>x.cat===c?row(x,i):'').join('');});b.innerHTML=h;} function mtTap(i,s){if(!mtOpen)return;const cid=mtOpen.cid;const x=mtItems(cid)[i];if(!x)return;let note='',cost='';if(s==='To Schedule'){const n=prompt('What needs to be done? (optional)','');if(n===null)return;note=n.trim();}if(s==='Booked'){const n=prompt('Booked for (date, time and who, e.g. 05/11 9am, Plumber Joe):','');if(n===null)return;note=n.trim();}if(s==='Done'){const n=prompt('Amount spent on '+x.item+' (optional, AUD):','');if(n===null)return;cost=n.replace('$','').trim();}mtSet(cid,x.cat,x.item,s,cost,note);if(s==='Done'&&isAdminUser()&&parseFloat(cost)>0&&confirm('Add $'+cost+' to '+(CLIENT_NAMES[cid]||cid)+"'s bill as a reimbursement?")){const p={id:'PR'+Date.now(),clientId:cid,amount:cost,desc:'Maintenance: '+x.item,method:'Bank Transfer',status:'Requested',response:'',job:'',kind:'Reimbursement',_ts:Date.now()};payLocal[p.id]=p;payCache.push(p);postNoWait({sheet:'Payment Requests',row:[p.id,cid,'PAL',cost,p.desc,p.method,'Requested',formatDateTimeStamp(),'','','','Reimbursement','']});}mtRender();} function mtRefresh(){if(typeof renderStaffRequestsFromCache==='function')renderStaffRequestsFromCache();if(typeof renderCalDayDetail==='function')renderCalDayDetail();mtDash();mtClientBox();} async function mtDash(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!meId().startsWith('STAFF'))return;await mtLoad();let box=document.getElementById('maintDash');if(!box){box=document.createElement('div');box.id='maintDash';const a=document.getElementById('stockDash')||document.getElementById('actCard');if(a)a.after(box);else tab.appendChild(box);}const cids=Object.keys(CLIENT_NAMES).filter(c=>!c.startsWith('STAFF')&&mtItems(c).length);const al=staffAllowed();const list=al?cids.filter(c=>al.includes(c)):cids;if(!list.length){box.innerHTML='';return;}box.innerHTML='<div class="section-title">MAINTENANCE</div>'+list.map(c=>{const t=mtList(c,'To Schedule'),b=mtList(c,'Booked');const txt=t.length||b.length?[t.length?t.length+' to schedule: '+t.map(x=>x.item).join(', '):'',b.length?b.length+' booked':''].filter(Boolean).join(' · '):'All up to date';return `<div onclick="openMaint('${c}','MAINT')" style="display:flex;align-items:center;gap:0.7rem;margin:0 1rem 0.5rem;padding:0.7rem;background:#fff;border:1px solid ${t.length?'#E8A000':'#E3DED4'};cursor:pointer;">${calAvatar(c,36)}<div style="flex:1;"><div style="font-size:0.85rem;">${staffEsc(CLIENT_NAMES[c]||c)}</div><div style="font-size:0.72rem;color:${t.length?'#8a6a3d':'#2E7D32'};">${staffEsc(txt)}</div></div><span style="font-size:0.7rem;color:#999;">OPEN &#8250;</span></div>`;}).join('');} async function mtClientBox(){const dash=document.getElementById('tabDashboard');const cid=meId();if(!dash||!cid||cid.startsWith('STAFF'))return;await mtLoad();const items=mtItems(cid);let box=document.getElementById('maintClient');if(!items.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='maintClient';const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');dash.insertBefore(box,anchor||null);}const cur=x=>mtCur[cid+'|'+x.item]||{};const chip=s=>`<span style="background:${MT_ST[s][1]};color:#fff;font-size:0.6rem;letter-spacing:0.1em;padding:0.15rem 0.45rem;white-space:nowrap;">${MT_ST[s][0]}</span>`;const row=x=>{const c=cur(x);const extra=[c.note,c.d?c.d.split(' ')[0]:''].filter(Boolean).join(' · ');return `<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.45rem 0;border-bottom:1px solid #EEE9E1;"><span style="font-size:0.82rem;color:#1A1A1A;">${staffEsc(x.item)} <span style="color:#999;font-size:0.68rem;">&middot; ${staffEsc(x.cat)}</span>${extra?`<br><span style="font-size:0.7rem;color:#8a8a8a;">${staffEsc(extra)}</span>`:''}</span>${c.s&&MT_ST[c.s]?chip(c.s):'<span style="font-size:0.68rem;color:#bbb;">not checked yet</span>'}</div>`;};const sub=t=>`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;margin:0.6rem 0 0.2rem;">${t}</div>`;const todo=mtList(cid,'To Schedule'),bk=mtList(cid,'Booked');const done=mtList(cid,'Done').sort((a,b)=>sortKeyDate(cur(b).d)-sortKeyDate(cur(a).d)).slice(0,5);let h=(todo.length?sub('TO SCHEDULE ('+todo.length+')')+todo.map(row).join(''):'')+(bk.length?sub('BOOKED')+bk.map(row).join(''):'')+(done.length?sub('RECENTLY DONE')+done.map(row).join(''):'');if(!todo.length&&!bk.length)h='<div style="font-size:0.8rem;color:#2E7D32;padding:0.3rem 0;">Your property is up to date.</div>'+h;const cats=[...new Set(items.map(x=>x.cat))];h+=`<details style="margin-top:0.6rem;"><summary style="cursor:pointer;font-size:0.7rem;letter-spacing:0.15em;color:#8a6a3d;">SEE ALL MAINTENANCE</summary>${cats.map(c=>sub(staffEsc(c||'OTHER').toUpperCase())+items.filter(x=>x.cat===c).map(row).join('')).join('')}</details>`;box.innerHTML='<div class="section-title">PROPERTY CARE</div><div style="margin:0 1rem 1rem;padding:0.4rem 0.9rem 0.8rem;background:#fff;border:1px solid #E3DED4;">'+h+'</div>';} function jrMove(){const dash=document.getElementById('tabDashboard');const sum=document.getElementById('journeySummary');if(!dash||!sum||sum.dataset.moved)return;const ttl=sum.previousElementSibling;const hdr=dash.querySelector('.profile-header');if(!hdr)return;hdr.after(sum);if(ttl&&ttl.classList.contains('section-title'))sum.before(ttl);sum.dataset.moved='1';} function jrMove2(){const dash=document.getElementById('tabDashboard');const sum=document.getElementById('journeySummary');if(!dash||!sum||dash.dataset.sup)return;let at=sum;['YOUR PAL SUPPORT','NEED TO REACH US DIRECTLY?'].forEach(t=>{const ttl=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()===t);if(!ttl)return;const box=ttl.nextElementSibling;at.after(ttl);if(box){ttl.after(box);at=box;}else at=ttl;});dash.dataset.sup='1';} function navTidy(){const nav=document.getElementById('clientNav');if(!nav||nav.dataset.tidy)return;nav.querySelectorAll('.nav-item-btn').forEach(b=>{const m=(b.getAttribute('onclick')||'').match(/showTab\('(\w+)'/);if(!m)return;const k=m[1];if(k==='payments'){const li=b.closest('li');if(li)li.style.display='none';return;}if(NAV_NAMES[k]){const ic=b.querySelector('.nav-icon');b.innerHTML=(ic?ic.outerHTML+' ':'')+NAV_NAMES[k];}});nav.dataset.tidy='1';document.querySelectorAll('#tabDashboard .card-label').forEach(l=>{if(l.textContent.trim()==='DAYS WORKED')l.textContent='SERVICE DAYS';});const it=document.querySelector('#tabInvoices .section-title');if(it&&!document.getElementById('invPayHolder')){const h=document.createElement('div');h.id='invPayHolder';it.before(h);}} async function navUnread(){const cid=meId();if(!cid||cid.startsWith('STAFF'))return;let n=0;try{const rows=await fetchSheet('Messages');n=rows.filter(r=>wsClean(r.c[0]?.v)===cid&&wsClean(r.c[1]?.v)!=='Client'&&!wsClean(r.c[4]?.v)).length;}catch(e){return;}const b=document.querySelector(`#clientNav .nav-item-btn[onclick*="'messages'"]`);if(b){let bd=b.querySelector('.nav-badge');if(!bd){bd=document.createElement('span');bd.className='nav-badge';bd.style.cssText='background:#D4A574;color:#1A1A1A;border-radius:10px;font-size:0.6rem;padding:0.05rem 0.45rem;margin-left:0.4rem;letter-spacing:0;';b.appendChild(bd);}bd.textContent=n;bd.style.display=n?'inline-block':'none';}const dash=document.getElementById('tabDashboard');const hdr=dash&&dash.querySelector('.profile-header');if(!hdr)return;let c=document.getElementById('msgCard');if(!c){c=document.createElement('div');c.id='msgCard';hdr.after(c);}c.innerHTML=n?`<div onclick="showTab('messages',document.querySelector('#clientNav .nav-item-btn[onclick*=&quot;messages&quot;]'))" style="margin:0.6rem 1rem 0.4rem;padding:0.9rem 1rem;background:#FFFFFF;border:1px solid #D4A574;border-left:3px solid #D4A574;display:flex;align-items:center;justify-content:space-between;gap:0.8rem;cursor:pointer;"><span style="font-size:0.85rem;color:#1A1A1A;">&#9993;&nbsp; You have <b>${n}</b> new message${n===1?'':'s'} from PAL</span><span style="font-size:0.68rem;letter-spacing:0.15em;color:#8A6A3D;">READ &#8250;</span></div>`:'';} function finNext(){if(document.getElementById('finModal')?.style.display==='flex'||!finQ.length)return;finOpen(finQ.shift());} function finOpen(x){let m=document.getElementById('finModal');if(!m){m=document.createElement('div');m.id='finModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:700;display:none;align-items:center;justify-content:center;padding:1rem;';document.body.appendChild(m);}const a=parseFloat(String(x.amount||'').replace('$',''))||0;m.innerHTML=`<div style="background:#FAF8F5;width:100%;max-width:440px;padding:1.3rem;font-family:Georgia,serif;border-top:2px solid #D4A574;"><div style="font-size:0.72rem;letter-spacing:0.2em;color:#8A6A3D;margin-bottom:0.3rem;">PAYMENT DETAILS</div><div style="font-size:1rem;color:#1A1A1A;margin-bottom:0.2rem;">${staffEsc(CLIENT_NAMES[x.cid]||x.cid||'')} &middot; $${a.toFixed(2)}</div><div style="font-size:0.75rem;color:#8a8a8a;margin-bottom:0.8rem;">${staffEsc(x.label||'')}</div><label>RECEIVED VIA</label><select id="finVia" onchange="finUpd(${a})">${FIN_M.map(f=>`<option>${f[0]}</option>`).join('')}</select><div id="finInvBox"><label>INVOICE NUMBER</label><input type="text" id="finInv" placeholder="e.g. INV-0123"><label style="display:flex;align-items:center;gap:0.5rem;margin-top:0.6rem;"><input type="checkbox" id="finGst" checked onchange="finUpd(${a})" style="width:auto;"> Price includes GST</label></div><div id="finFeeBox" style="display:none;"><label>PROCESSING FEE (AUD)</label><input type="text" id="finFee" placeholder="e.g. 3.50" oninput="finUpd(${a})"></div><div id="finSum" style="font-size:0.8rem;color:#555;margin:0.8rem 0;line-height:1.6;"></div><button class="btn" onclick="finSave('${x.id}',${a},'${x.cid||''}')">SAVE</button><button class="btn" style="background:transparent;color:#8a8a8a;border:none;margin-top:0.3rem;" onclick="finClose()">SKIP FOR NOW</button></div>`;m.style.display='flex';finUpd(a);} function finVals(a){const via=document.getElementById('finVia').value;const to=(FIN_M.find(f=>f[0]===via)||[])[1]||'Business';const inv=to!=='Personal';const gst=inv&&document.getElementById('finGst').checked?Math.round(a/11*100)/100:0;const fee=/link|card/i.test(via)?(parseFloat(document.getElementById('finFee').value.replace('$',''))||0):0;return {via,to,inv,gst,fee,num:inv?document.getElementById('finInv').value.trim():''};} function finUpd(a){const v=finVals(a);document.getElementById('finInvBox').style.display=v.inv?'block':'none';document.getElementById('finFeeBox').style.display=/link|card/i.test(v.via)?'block':'none';document.getElementById('finSum').innerHTML=v.inv?`GST included: <b>$${v.gst.toFixed(2)}</b>${v.fee?` &middot; Fee: $${v.fee.toFixed(2)} &middot; You receive: <b>$${(a-v.fee).toFixed(2)}</b>`:''}`:'Personal account: no invoice and no GST recorded for this payment.';} function finSave(id,a,cid){const v=finVals(a);_postNoWaitFin({action:'updateRow',sheet:'Payment Requests',idField:'RequestID',id,updates:{Method:v.via,InvoiceNo:v.num,GST:v.gst,Fee:v.fee,PaidTo:v.to}});const ex={method:v.via,invoice:v.num,gst:v.gst,fee:v.fee,paidTo:v.to,_fin:Date.now()};const p=payCache.find(x=>x.id===id);if(p)Object.assign(p,ex);if(payLocal[id])Object.assign(payLocal[id],ex);finClose();} function finClose(){const m=document.getElementById('finModal');if(m)m.style.display='none';setTimeout(finNext,300);} function aboutTidy(){const pg=document.querySelector('#tabAbout .about-page');if(!pg||pg.dataset.v2)return;pg.dataset.v2='1';const chip=(a,b)=>`<div style="flex:1 1 120px;background:#FFFFFF;border:1px solid #E3DED4;padding:0.8rem 0.6rem;text-align:center;"><div style="font-size:0.9rem;color:#1A1A1A;margin-bottom:0.2rem;">${a}</div><div style="font-size:0.6rem;letter-spacing:0.15em;color:#8a8a8a;">${b}</div></div>`;const p=t=>`<p style="font-size:0.92rem;line-height:1.85;color:#444;margin:0 0 1rem;">${t}</p>`;pg.innerHTML=`<div style="max-width:560px;margin:0 auto;padding:1.6rem 1.2rem 2rem;text-align:center;font-family:Georgia,serif;"><div style="width:130px;height:130px;border-radius:50%;overflow:hidden;margin:0 auto 1rem;border:3px solid #D4A574;box-shadow:0 0 0 5px #FFFFFF,0 6px 20px rgba(0,0,0,0.08);"><img src="luz_portrait_bw_pal_badge.png" alt="Pamela Luz" style="width:100%;height:100%;object-fit:cover;display:block;"></div><div style="font-size:1.4rem;color:#1A1A1A;letter-spacing:0.04em;">Pamela Luz</div><div style="font-size:0.66rem;letter-spacing:0.22em;color:#8A6A3D;margin:0.4rem 0 1.2rem;">OWNER &amp; FOUNDER</div><div style="width:48px;height:1px;background:#D4A574;margin:0 auto 1.4rem;"></div><div style="text-align:left;">${p('After years leading operations in the corporate world, I chose to build something of my own: a business where I could be close to the people I work with.')}${p('At PAL, every client has a name, a story and a routine that I take the time to understand. I am personally involved, I listen, and I care for your home, your projects and your time as I would my own.')}${p('My strengths are finance, project management, websites and lifestyle organisation. Whatever you hand over to me, you can expect real attention to detail, honest communication and the dedication to always go the extra mile.')}</div><div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin:1.4rem 0;">${chip('Finance','BUDGETS &amp; ADMIN')}${chip('Projects','PLANNING &amp; DELIVERY')}${chip('Websites','BUILD &amp; MANAGE')}${chip('Lifestyle','HOME &amp; ROUTINE')}</div><div style="font-style:italic;color:#1A1A1A;font-size:1rem;line-height:1.7;padding:1.1rem 0.5rem;border-top:1px solid #D4A574;border-bottom:1px solid #D4A574;margin-bottom:1.4rem;">"Having you as a client is a privilege I never take for granted."</div><div style="font-size:0.62rem;letter-spacing:0.2em;color:#8a8a8a;margin-bottom:0.7rem;">FIND ME ON</div><div class="about-links"><a href="https://www.linkedin.com/in/p%C3%A2mela-l-55730bb8/" target="_blank" class="about-link-btn">LINKEDIN</a><a href="https://www.airbnb.com.au/users/profile/about?context=host" target="_blank" class="about-link-btn">AIRBNB CO-HOST</a><a href="https://app.mable.com.au/profile/worker/800859" target="_blank" class="about-link-btn">MABLE</a></div></div>`;} async function xeroCall(action,extra){const r=await fetch(SCRIPT_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({action},extra||{}))});return r.json();} async function xeroBox(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!isAdminUser()||meId()!=='STAFF001')return;let box=document.getElementById('xeroDash');if(!box){box=document.createElement('div');box.id='xeroDash';tab.appendChild(box);}const wrap=h=>'<div class="section-title">XERO</div><div style="margin:0 1rem 1rem;padding:1rem;background:#fff;border:1px solid #E3DED4;font-size:0.82rem;line-height:1.6;">'+h+'</div>';box.innerHTML=wrap('<div class="empty-state">Loading...</div>');try{xeroSt=await xeroCall('xeroStatus');}catch(e){xeroSt=null;}const st=xeroSt||{};if(!st.success){box.innerHTML=wrap('Could not check Xero right now.<div style="font-size:0.72rem;color:#8a8a8a;margin-top:0.3rem;">Reason: '+staffEsc(String(st.error||(xeroSt===null?'no answer from the server':'unknown')))+'</div><a href="#" style="color:#8a6a3d;font-size:0.76rem;" onclick="(document.getElementById(&#39;xeroDash&#39;)||{}).remove&&document.getElementById(&#39;xeroDash&#39;).remove();xeroBox();return false;">Try again</a>');return;}if(!st.keys){box.innerHTML=wrap('Add <b>XERO_CLIENT_ID</b> and <b>XERO_CLIENT_SECRET</b> in Apps Script &gt; Project Settings &gt; Script Properties.');return;}if(!st.connected){box.innerHTML=wrap('<div style="margin-bottom:0.7rem;">PAL is not connected to Xero yet.</div><button class="btn" onclick="xeroConnect()">CONNECT TO XERO</button><button class="btn" style="background:transparent;color:#8a6a3d;border:1px solid #D4A574;margin-top:0.5rem;" onclick="xeroBox()">I HAVE CONNECTED, REFRESH</button>');return;}let accts=[];try{const r=await xeroCall('xeroAccounts');accts=r.accounts||[];}catch(e){}const s=st.settings||{};const opt=sel=>accts.map(a=>`<option value="${a.id}" ${a.id===sel?'selected':''}>${staffEsc(a.name)}</option>`).join('');box.innerHTML=wrap(`<div style="color:#2E7D32;margin-bottom:0.6rem;">&#10003; Connected to ${staffEsc(st.org||'Xero')}</div><label>PAYMENT LINK / SQUARE / CARD GOES TO</label><select id="xSq"><option value="">Choose...</option>${opt(s.squareId)}</select><label>BANK TRANSFER / CASH GOES TO</label><select id="xBk"><option value="">Choose...</option>${opt(s.bankId)}</select><label>SALES ACCOUNT CODE</label><input type="text" id="xSales" value="${staffEsc(s.salesCode||'200')}"><label>FEES ACCOUNT CODE</label><input type="text" id="xFee" value="${staffEsc(s.feeCode||'404')}"><label>FEES TAX RATE</label><select id="xFeeTax"><option value="EXEMPTEXPENSES" ${s.feeTax!=='INPUT'?'selected':''}>GST Free Expenses</option><option value="INPUT" ${s.feeTax==='INPUT'?'selected':''}>GST on Expenses</option></select><button class="btn" style="margin-top:0.8rem;" onclick="xeroSave()">SAVE XERO SETTINGS</button><div class="success-msg" id="xMsg"></div><button class="btn" style="background:transparent;color:#999;border:none;margin-top:0.3rem;" onclick="xeroDisc()">DISCONNECT</button>`);} async function xeroConnect(){const w=window.open('','_blank');const r=await xeroCall('xeroAuthUrl');if(r&&r.url){if(w)w.location=r.url;else location.href=r.url;}else if(w)w.close();} async function xeroSave(){const g=id=>document.getElementById(id).value.trim();const settings={squareId:g('xSq'),bankId:g('xBk'),salesCode:g('xSales'),feeCode:g('xFee'),feeTax:g('xFeeTax')};const r=await xeroCall('xeroSaveSettings',{settings});const m=document.getElementById('xMsg');if(m)m.textContent=r&&r.success?'Saved!':'Could not save.';if(r&&r.success&&xeroSt)xeroSt.settings=settings;} async function xeroDisc(){if(!confirm('Disconnect PAL from Xero?'))return;await xeroCall('xeroDisconnect');xeroBox();} function visitMail(cid,ev,job,label,mins){try{if(!cid)return;postNoWait({action:'visitEmail',clientId:cid,event:ev,job:job||'',label:label||'',mins:mins||0});}catch(e){}} async function xeroPending(){const box=document.getElementById('xeroDash');if(!box||!(xeroSt&&xeroSt.connected&&xeroSt.settings&&xeroSt.settings.bankId))return;let rows=[];try{rows=await fetchSheet('Payment Requests');}catch(e){return;}const from=new Date(2026,9,29).getTime();const dd=d=>String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear();xeroPendList=rows.map(r=>{const d=msgParseDate(r.c[9])||msgParseDate(r.c[7]);return {id:wsClean(r.c[0]?.v),cid:wsClean(r.c[1]?.v),amount:wsClean(r.c[3]?.v),label:wsClean(r.c[4]?.v),status:wsClean(r.c[6]?.v),d,kind:wsClean(r.c[11]?.v),inv:wsClean(r.c[13]?.v),to:wsClean(r.c[16]?.v)};}).filter(p=>{const c=payCache.find(x=>x.id===p.id);return p.id&&p.status==='Paid'&&!p.inv&&!(c&&c.invoice)&&p.to!=='Personal'&&p.kind!=='Reimbursement'&&p.d&&p.d.getTime()>=from;});xeroPendList.forEach(p=>{p.date=dd(p.d);});let el=document.getElementById('xeroPend');if(!el){el=document.createElement('div');el.id='xeroPend';el.style.cssText='margin:0 1rem 1rem;padding:1rem;background:#fff;border:1px solid #E3DED4;font-size:0.82rem;line-height:1.6;';box.appendChild(el);}if(!xeroPendList.length){el.innerHTML='<div style="color:#2E7D32;">&#10003; All paid payments are in Xero.</div>';return;}el.innerHTML='<div style="letter-spacing:0.15em;font-size:0.72rem;color:#8A6A3D;margin-bottom:0.5rem;">PAID, NOT IN XERO YET</div>'+xeroPendList.map((p,i)=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.45rem 0;border-top:1px solid #F0ECE4;"><div>${staffEsc((typeof CLIENT_NAMES==='object'&&CLIENT_NAMES[p.cid])||p.cid)} &middot; $${staffEsc(p.amount)}<br><span style="color:#999;font-size:0.72rem;">${staffEsc(p.date)} &middot; ${staffEsc(p.label)}</span></div><button class="btn" style="width:auto;padding:0.4rem 0.8rem;margin:0;" onclick="xeroSendOld(${i})">SEND TO XERO</button></div>`).join('');} function xeroSendOld(i){const p=xeroPendList[i];if(!p)return;finDates[p.id]=p.date;finOpen({id:p.id,amount:p.amount,label:p.label,cid:p.cid});} function revFold(items,anchor){if(!anchor||items.length<=1||anchor.nextElementSibling&&anchor.nextElementSibling.classList.contains('rev-more'))return;const rest=items.slice(1);rest.forEach(e=>e.style.display='none');const b=document.createElement('button');b.className='btn btn-sm rev-more';b.style.cssText='width:auto;margin:0 1rem 1rem;background:transparent;color:#8a6a3d;border:1px solid #D4A574;';const lab='SHOW ALL REVIEWS ('+items.length+')';b.textContent=lab;let open=false;b.onclick=()=>{open=!open;rest.forEach(e=>e.style.display=open?'':'none');b.textContent=open?'SHOW LESS':lab;};anchor.after(b);} function clientJoinScreen(ref){const ls=document.getElementById('loginScreen');if(!ls||document.getElementById('clientJoinBox'))return;[...ls.children].forEach(c=>c.style.display='none');const f=document.createElement('div');f.id='clientJoinBox';f.className='login-box';f.style.maxWidth='420px';const fld=(id,label,type,ph)=>`<label style="display:block;font-size:0.65rem;letter-spacing:0.15em;color:#8a8a8a;margin:0.6rem 0 0.25rem;text-align:left;">${label}</label><input id="${id}" type="${type}" placeholder="${ph}" style="margin-bottom:0;">`;f.innerHTML=`<h2>CREATE YOUR ACCOUNT</h2><div style="font-size:0.78rem;color:#6b6b6b;margin-bottom:0.6rem;line-height:1.6;">${ref?'You were invited by a PAL client. Your 15% welcome discount will be applied to your first service. ':''}Fill in your details and PAL will confirm your account by email.</div>${fld('cjName','FULL NAME *','text','Your full name')}${fld('cjEmail','EMAIL *','email','you@email.com')}${fld('cjPhone','PHONE *','tel','04xx xxx xxx')}${fld('cjAddr','SUBURB OR ADDRESS','text','e.g. Pyrmont NSW')}${fld('cjPass','CREATE A PASSWORD * (8+ characters)','password','')}${fld('cjPass2','CONFIRM PASSWORD *','password','')}<button class="btn" style="margin-top:1rem;" onclick="clientJoinSubmit('${ref}')">CREATE MY ACCOUNT</button><div class="error" id="cjError"></div><div style="margin-top:0.8rem;font-size:0.72rem;"><a href="${location.pathname}" style="color:#8a8a8a;">Already have an account? Log in</a></div>`;ls.appendChild(f);ls.style.display='flex';} async function clientJoinSubmit(ref){const v=id=>(document.getElementById(id)?.value||'').trim();const err=document.getElementById('cjError');if(!v('cjName')||!v('cjEmail')||!v('cjPhone')){err.textContent='Please fill in your name, email and phone.';return;}if(v('cjPass').length<8){err.textContent='Your password must have at least 8 characters.';return;}if(v('cjPass')!==v('cjPass2')){err.textContent='The passwords do not match.';return;}err.textContent='Sending...';try{const j=await (await postToScript({action:'refSignup',ref,name:v('cjName'),email:v('cjEmail').toLowerCase(),phone:v('cjPhone'),address:v('cjAddr'),password:v('cjPass')})).json();if(!j.success){err.textContent=j.error||'Could not send. Please try again.';return;}history.replaceState(null,'',location.pathname);document.getElementById('clientJoinBox').innerHTML='<h2>THANK YOU!</h2><div style="font-size:0.85rem;color:#6b6b6b;line-height:1.7;">We received your details. PAL will review them and email you as soon as your account is ready.</div>';}catch(e){err.textContent='Connection error. Please try again.';}} async function refClientCard(cid){try{if(!cid||String(cid).indexOf('STAFF')===0)return;const tab=document.getElementById('tabDashboard');if(!tab)return;let box=document.getElementById('refCard');if(!box){box=document.createElement('div');box.id='refCard';tab.appendChild(box);}const j=await xeroCall('refInfo');if(!j||!j.success){box.innerHTML='';return;}const vs=(j.vouchers||[]).filter(v=>v.status!=='Used');box.innerHTML=`<div class="section-title">INVITE A FRIEND</div><div style="margin:0 1rem 1rem;padding:1rem;background:#fff;border:1px solid #E3DED4;border-left:3px solid #D4A574;font-size:0.82rem;line-height:1.6;">Share PAL with a friend. They get <b>${j.percent}% off</b> their first service, and you get <b>${j.percent}% off</b> your next one after their first service.<div style="margin:0.7rem 0;padding:0.5rem;background:#FAF8F5;border:1px solid #E3DED4;font-size:0.75rem;word-break:break-all;">${staffEsc(j.link)}</div><button class="btn btn-sm" style="width:auto;" onclick="refShare('${staffEsc(j.link)}')">SHARE MY LINK</button><span id="refMsg" style="margin-left:0.6rem;color:#2E7D32;font-size:0.75rem;"></span>${vs.length?'<div style="margin-top:0.8rem;">'+vs.map(v=>`<div style="color:${v.status==='Available'?'#2E7D32':'#8a6a3d'};">${v.status==='Available'?'&#10003;':'&#9679;'} ${v.percent}% off: ${staffEsc(v.reason)}${v.status==='Pending'?' (unlocks after their first service)':''}</div>`).join('')+'</div>':''}</div>`;}catch(e){}} async function refShare(link){const txt='I use PAL for help with my home and life admin in Sydney. Sign up with my link and get 15% off your first service: '+link;try{if(navigator.share){await navigator.share({title:'PAL',text:txt});return;}}catch(e){return;}try{await navigator.clipboard.writeText(txt);const m=document.getElementById('refMsg');if(m)m.textContent='Copied!';}catch(e){prompt('Copy your link:',link);}} async function refAdminBox(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!isAdminUser())return;let box=document.getElementById('refAdmin');if(!box){box=document.createElement('div');box.id='refAdmin';const x=document.getElementById('xeroDash');if(x)x.before(box);else tab.appendChild(box);}let list=[];try{const j=await xeroCall('refPending');list=(j&&j.signups)||[];}catch(e){}const join='https://app.pallifestyle.com.au/?join=1';box.innerHTML=`<div class="section-title">NEW CLIENT SIGN-UPS${list.length?' <span style="color:#D4A574;">('+list.length+')</span>':''}</div><div style="margin:0 1rem 1rem;padding:1rem;background:#fff;border:1px solid #E3DED4;font-size:0.82rem;line-height:1.6;">`+(list.length?list.map(s=>`<div style="padding:0.5rem 0;border-bottom:1px solid #F0ECE4;"><b>${staffEsc(s.name)}</b> &middot; ${staffEsc(s.phone)}<br><span style="color:#8a8a8a;font-size:0.75rem;">${staffEsc(s.email)}${s.address?' &middot; '+staffEsc(s.address):''} &middot; ${staffEsc(s.created)}</span>${s.ref?`<br><span style="color:#8a6a3d;font-size:0.75rem;">Referred by ${staffEsc(s.refName)} (15% for both)</span>`:''}<div style="margin-top:0.4rem;"><button class="btn btn-sm" style="width:auto;margin:0 0.4rem 0 0;" onclick="refDecide('refApprove','${s.id}')">APPROVE</button><button class="btn btn-sm" style="width:auto;margin:0;background:transparent;color:#999;border:1px solid #ddd;" onclick="refDecide('refReject','${s.id}')">REJECT</button></div></div>`).join(''):'<div style="color:#8a8a8a;">No new sign-ups.</div>')+`<div style="margin-top:0.8rem;">Invite a new client: <span style="font-size:0.75rem;word-break:break-all;">${join}</span></div><button class="btn btn-sm" style="width:auto;margin-top:0.4rem;" onclick="refShareJoin()">COPY INVITE LINK</button><span id="refJoinMsg" style="margin-left:0.6rem;color:#2E7D32;font-size:0.75rem;"></span></div>`;} async function refShareJoin(){const l='https://app.pallifestyle.com.au/?join=1';try{await navigator.clipboard.writeText(l);document.getElementById('refJoinMsg').textContent='Copied!';}catch(e){prompt('Copy the link:',l);}} async function refDecide(act,id){if(act==='refReject'&&!confirm('Reject this sign-up?'))return;const j=await xeroCall(act,{signupId:id});if(!j||!j.success){alert((j&&j.error)||'Error');return;}if(act==='refApprove')alert('Approved! Client ID: '+j.clientId+'. A welcome email was sent.');refAdminBox();} async function dayRender(){const tab=document.getElementById('tabStaffProfile');if(!tab||meId()!=='STAFF001')return;let box=document.getElementById('dayCard');if(!box){box=document.createElement('div');box.id='dayCard';const pb=tab.querySelector('.staff-profile-box');if(pb)pb.after(box);else tab.prepend(box);}box.style.display='';box.innerHTML='<div class="section-title">MY DAY</div><div class="empty-state">Loading...</div>';try{const j=await xeroCall('dayList',{month:dayDMY(new Date()).slice(3)});dayEntries=(j&&j.entries)||[];}catch(e){}try{await loadWorkSessions();}catch(e){}dayPaint();} function dayPaint(){const box=document.getElementById('dayCard');if(!box)return;const today=dayDMY(new Date());const t=dayGet();const td=dayEntries.filter(e=>e.date===today);const sum=(list,ty)=>list.filter(e=>e.type===ty).reduce((a,e)=>a+(ty==='Expense'?e.amount:e.minutes),0);const workMs=(typeof workSessionsCache!=='undefined'?workSessionsCache:[]).filter(s=>(s.staff==='STAFF001'||!s.staff)&&s.start&&dayDMY(new Date(s.start))===today).reduce((a,s)=>a+workSessionMs(s),0);const tr=sum(td,'Travel'),wa=sum(td,'Waiting'),ex=sum(td,'Expense'),wk=workMs/60000;const card=(l,v)=>`<div class="summary-card" style="background:#fff;border:1px solid #E3DED4;padding:0.7rem;text-align:center;"><div style="font-size:1.1rem;">${v}</div><div style="font-size:0.6rem;letter-spacing:0.12em;color:#8a8a8a;">${l}</div></div>`;const btn='class="btn" style="width:auto;margin:0.3rem 0.4rem 0 0;padding:0.6rem 1rem;"';let top;if(t){top=`<div style="text-align:center;"><div style="letter-spacing:0.2em;font-size:0.72rem;color:#8a6a3d;">${t.type==='Travel'?(t.dir==='back'?'TRAVELLING BACK':t.dir==='to'?'TRAVELLING TO CLIENT':'TRAVELLING'):'WAITING'}${t.clientId?' &middot; '+staffEsc(dayCname(t.clientId)):''}</div><div id="dayElapsed" style="font-size:2rem;margin:0.3rem 0;">0h 00m</div><button ${btn} onclick="dayStop()">STOP</button></div>`;}else{top=`<select id="dayClient" style="margin-bottom:0.4rem;">${dayClientOpts()}</select><button ${btn} onclick="dayStartDir('to')">&#128205; TRAVEL TO CLIENT</button><button ${btn} onclick="dayStartDir('back')">TRAVEL BACK / ERRAND</button><button ${btn} onclick="dayStart('Waiting')">START WAITING</button><div style="font-size:0.72rem;color:#8a8a8a;margin-top:0.5rem;">Work time comes from your CHECK IN / CHECK OUT as usual.</div>`;}const mo=dayEntries;box.innerHTML=`<div class="section-title">MY DAY</div><div style="margin:0 1rem 1rem;padding:1rem;background:#fff;border:1px solid #E3DED4;border-left:3px solid #D4A574;">${top}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin:0 1rem 1rem;">${card('TRAVEL TODAY',dayMin(tr))}${card('WAITING TODAY',dayMin(wa))}${card('WORK TODAY',dayMin(wk))}${card('TOTAL DAY',dayMin(tr+wa+wk))}${card('EXPENSES TODAY','$'+ex.toFixed(2))}${card('THIS MONTH','$'+sum(mo,'Expense').toFixed(2)+' &middot; '+dayMin(sum(mo,'Travel')+sum(mo,'Waiting')))}</div><div style="margin:0 1rem 1rem;padding:1rem;background:#fff;border:1px solid #E3DED4;font-size:0.82rem;"><div style="letter-spacing:0.15em;font-size:0.7rem;color:#8A6A3D;margin-bottom:0.4rem;">ADD EXPENSE</div><select id="dayCat">${DAY_CATS.map(c=>`<option>${c}</option>`).join('')}</select><input id="dayAmt" type="number" step="0.01" placeholder="Amount (AUD)"><select id="dayExClient">${dayClientOpts()}</select><input id="dayNote" type="text" placeholder="Note (optional)"><button class="btn btn-sm" style="width:auto;margin-top:0.4rem;" onclick="dayExpense()">SAVE EXPENSE</button></div><div style="margin:0 1rem 1rem;font-size:0.8rem;">${td.length?'<div style="letter-spacing:0.15em;font-size:0.7rem;color:#8A6A3D;margin-bottom:0.3rem;">TODAY</div>'+td.map(e=>`<div style="display:flex;justify-content:space-between;gap:0.5rem;padding:0.4rem 0;border-bottom:1px solid #F0ECE4;"><span>${e.type==='Expense'?staffEsc(e.category)+' $'+Number(e.amount).toFixed(2):e.type+' '+staffEsc(e.start)+' to '+staffEsc(e.end)+' ('+dayMin(e.minutes)+')'}${e.clientId?' &middot; '+staffEsc(dayCname(e.clientId)):''}${e.note?' &middot; '+staffEsc(e.note):''}</span><a href="#" style="color:#999;text-decoration:none;" onclick="dayDel('${e.id}');return false;">&#10005;</a></div>`).join(''):''}</div>`;dayTick();} function dayDMY(d){return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear();} function dayHM(d){return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');} function dayGet(){try{return JSON.parse(localStorage.getItem('palDayTimer')||'null');}catch(e){return null;}} function daySet(v){try{if(v)localStorage.setItem('palDayTimer',JSON.stringify(v));else localStorage.removeItem('palDayTimer');}catch(e){}} function dayMin(m){m=Math.round(m||0);return Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';} function dayCname(id){return id?((typeof CLIENT_NAMES==='object'&&CLIENT_NAMES[id])||id):'';} function dayClientOpts(){const n=(typeof CLIENT_NAMES==='object'&&CLIENT_NAMES)||{};return '<option value="">Choose a client</option><option value="">No client (errand)</option>'+Object.keys(n).filter(k=>/^C[0-9]+$/.test(k)).map(k=>`<option value="${k}">${staffEsc(n[k])}</option>`).join('');} function dayTick(){const t=dayGet();const el=document.getElementById('dayElapsed');if(t&&el)el.textContent=dayMin((Date.now()-t.start)/60000);} function dayStart(type){if(dayGet())return;const c=document.getElementById('dayClient');daySet({type,start:Date.now(),clientId:c?c.value:''});dayPaint();} async function dayAdd(e){const tmp=Object.assign({id:'tmp'+Date.now()},e);dayEntries.push(tmp);dayPaint();try{const j=await xeroCall('dayAdd',{entry:e});if(j&&j.success)tmp.id=j.id;else{dayEntries=dayEntries.filter(x=>x!==tmp);alert('Could not save: '+((j&&j.error)||'error'));}}catch(err){dayEntries=dayEntries.filter(x=>x!==tmp);alert('Connection error. Please try again.');}dayPaint();} function dayStop(){const t=dayGet();if(!t)return;const s=new Date(t.start),n=new Date();daySet(null);dayAdd({type:t.type,date:dayDMY(s),start:dayHM(s),end:dayHM(n),minutes:Math.round((n-s)/60000),clientId:t.clientId||'',amount:0,category:'',note:''});} function dayExpense(){const v=id=>(document.getElementById(id)?.value||'').trim();const a=parseFloat(v('dayAmt').replace('$',''));if(!(a>0)){alert('Please enter the amount.');return;}const n=new Date();dayAdd({type:'Expense',date:dayDMY(n),start:dayHM(n),end:'',minutes:0,clientId:v('dayExClient'),amount:a,category:v('dayCat'),note:v('dayNote')});} async function dayDel(id){if(!confirm('Delete this entry?'))return;if(String(id).indexOf('tmp')===0)return;const j=await xeroCall('dayDelete',{id});if(j&&j.success){dayEntries=dayEntries.filter(e=>e.id!==id);dayPaint();}else alert('Could not delete.');} function spIsOpen(s){return ['Requested','Approved','Reported','Quote sent','Booked'].includes(s);} async function spLoad(){try{const j=await xeroCall('supplyList');if(j&&j.success)spItems=j.items||[];}catch(e){}} function spActs(x,staff){if(!spIsOpen(x.status))return '';const g='background:transparent;color:#8a6a3d;border:1px solid #D4A574;';const b=(l,a,c)=>`<button class="btn btn-sm" style="width:auto;margin:0.35rem 0.3rem 0 0;${c||''}" onclick="spAct('${x.id}','${a}')">${l}</button>`;if(staff){if(x.kind==='Shopping')return b('I BOUGHT IT','bought')+b('CANCEL','cancel',g);return (x.status!=='Booked'?b('ADD QUOTE','quote',g)+b('BOOK','book'):'')+b('DONE','done')+b('CANCEL','cancel',g);}if(x.kind==='Shopping')return b('PAL, PLEASE BUY','approve')+b('I BOUGHT IT','boughtSelf',g)+b('DECLINE','decline',g);if(x.status==='Booked')return '';return b(x.status==='Quote sent'?'APPROVE QUOTE':'APPROVE','approve')+b('DECLINE','decline',g);} function spCard(x,staff,showClient){const s=SP_ST[x.status]||[x.status,'#999'];const q=x.qty?staffEsc(x.qty+' '+(x.unit||''))+' &middot; ':'';const info=[x.category,x.location].filter(Boolean).map(staffEsc).join(' &middot; ');const det=[x.supplier?'Supplier: '+staffEsc(x.supplier):'',x.quote?'Quote: $'+staffEsc(x.quote):'',x.scheduledFor?'Booked for: '+staffEsc(x.scheduledFor):'',x.cost&&Number(x.cost)>0?'Cost: $'+staffEsc(x.cost):''].filter(Boolean).join(' &middot; ');return `<div style="margin:0 1rem 0.5rem;padding:0.75rem;background:#fff;border:1px solid #E3DED4;border-left:3px solid ${s[1]};font-size:0.8rem;line-height:1.5;"><div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:flex-start;"><div style="min-width:0;">${showClient?`<div style="font-size:0.7rem;color:#8a6a3d;">${staffEsc(CLIENT_NAMES[x.clientId]||x.clientId)}</div>`:''}<div style="font-size:0.9rem;color:#1A1A1A;">${q}${staffEsc(x.item)}</div>${info?`<div style="color:#8a8a8a;font-size:0.72rem;">${info}</div>`:''}</div><span style="background:${s[1]};color:#fff;font-size:0.58rem;letter-spacing:0.1em;padding:0.15rem 0.45rem;white-space:nowrap;">${s[0]}</span></div><div style="color:#8a8a8a;font-size:0.7rem;margin-top:0.2rem;">${x.kind==='Shopping'?'Requested':'Reported'} by ${staffEsc(x.requestedBy)} &middot; ${staffEsc(x.requestedAt)}${!spIsOpen(x.status)&&x.actionAt?' &middot; '+staffEsc(x.status)+' by '+staffEsc(x.actionBy)+' '+staffEsc(x.actionAt):''}</div>${det?`<div style="font-size:0.74rem;margin-top:0.2rem;">${det}</div>`:''}${x.note?`<div style="font-size:0.74rem;color:#6b6b6b;margin-top:0.2rem;">${staffEsc(x.note)}</div>`:''}${spActs(x,staff)}</div>`;} function spPanel(box,staff,cid){const list=spItems.filter(x=>!cid||x.clientId===cid).sort((a,b)=>String(b.id).localeCompare(String(a.id)));const open=list.filter(x=>spIsOpen(x.status));const hist=list.filter(x=>!spIsOpen(x.status)).slice(0,30);const sec=(t,arr)=>arr.length?`<div style="font-size:0.65rem;letter-spacing:0.2em;color:#999;margin:0.6rem 1rem 0.3rem;">${t} (${arr.length})</div>`+arr.map(x=>spCard(x,staff,!cid)).join(''):'';const hid='spHist'+(cid||'All');box.innerHTML=`<div class="section-title">SHOPPING &amp; MAINTENANCE</div>`+(open.length?sec('SHOPPING LIST',open.filter(x=>x.kind==='Shopping'))+sec('MAINTENANCE',open.filter(x=>x.kind!=='Shopping')):'<div class="empty-state">Nothing pending.</div>')+`<div style="margin:0.4rem 1rem 0.6rem;"><button class="btn btn-sm" style="width:auto;margin:0 0.4rem 0 0;" onclick="spAddForm('${cid||''}',${staff})">+ ADD ITEM</button>${hist.length?`<button class="btn btn-sm" style="width:auto;margin:0;background:transparent;color:#8a6a3d;border:1px solid #D4A574;" onclick="const h=document.getElementById('${hid}');h.style.display=h.style.display==='none'?'':'none';">HISTORY (${hist.length})</button>`:''}</div><div id="spForm${cid||'All'}"></div><div id="${hid}" style="display:none;">${hist.map(x=>spCard(x,staff,!cid)).join('')}</div>`;} function spAddForm(cid,staff){const f=document.getElementById('spForm'+(cid||'All'));if(!f)return;if(f.innerHTML){f.innerHTML='';return;}const n=(typeof CLIENT_NAMES==='object'&&CLIENT_NAMES)||{};const cl=staff&&!cid?`<select id="spfClient">${Object.keys(n).filter(k=>/^C[0-9]+$/.test(k)).map(k=>`<option value="${k}">${staffEsc(n[k])}</option>`).join('')}</select>`:'';f.innerHTML=`<div style="margin:0 1rem 1rem;padding:0.9rem;background:#fff;border:1px solid #E3DED4;font-size:0.8rem;">${cl}<select id="spfKind"><option value="Shopping">Shopping list</option><option value="Maintenance">Maintenance</option></select><input id="spfItem" type="text" placeholder="Item (e.g. Toilet paper, Leaking tap)"><div style="display:flex;gap:0.4rem;"><input id="spfQty" type="number" min="0" step="1" placeholder="Qty" style="flex:1;"><select id="spfUnit" style="flex:1;">${SP_UNITS.map(u=>`<option>${u}</option>`).join('')}</select></div><input id="spfCat" type="text" placeholder="Category (e.g. Bathroom, Kitchen)"><input id="spfLoc" type="text" placeholder="Where (optional, e.g. Main bathroom)"><input id="spfNote" type="text" placeholder="Note (optional)"><button class="btn btn-sm" style="width:auto;margin-top:0.4rem;" onclick="spAddSave('${cid||''}')">SAVE</button></div>`;} async function spAddSave(cid){const v=id=>(document.getElementById(id)?.value||'').trim();const it={clientId:cid||v('spfClient'),kind:v('spfKind'),item:v('spfItem'),qty:v('spfQty'),unit:v('spfQty')?v('spfUnit'):'',category:v('spfCat'),location:v('spfLoc'),note:v('spfNote')};if(!it.item){alert('Please enter the item.');return;}const j=await xeroCall('supplyAdd',{item:it});if(!j||!j.success){alert((j&&j.error)||'Error');return;}await spLoad();spRenderAll();} async function spAct(id,act){const x=spItems.find(i=>i.id===id);if(!x)return;const p={id,act};if(act==='bought'){const c=prompt('How much did you spend? (AUD) A reimbursement request will be sent to the client. Leave 0 if nothing to reimburse.','');if(c===null)return;p.cost=c;}if(act==='quote'){const s=prompt('Supplier name:',x.supplier||'');if(s===null)return;const q=prompt('Quote amount (AUD):',x.quote||'');if(q===null)return;p.supplier=s;p.quote=q;p.note=prompt('Quote details (optional):','')||'';}if(act==='book'){const d=prompt('Booked for (date and time, e.g. 05/11 10am):','');if(d===null)return;p.date=d;if(!x.supplier)p.supplier=prompt('Supplier name (optional):','')||'';}if(act==='done'){const c=prompt('Final cost (AUD). Leave 0 if none:',x.quote||'');if(c===null)return;p.cost=c;if(parseFloat(c)>0)p.palPaid=confirm('Did PAL pay the supplier? OK = yes, send a reimbursement request to the client. Cancel = the client paid directly.');}if(act==='cancel'||act==='decline'){if(!confirm(act==='cancel'?'Cancel this request?':'Decline this request?'))return;p.note=prompt('Reason (optional):','')||'';}const j=await xeroCall('supplyAct',p);if(!j||!j.success){alert((j&&j.error)||'Error');return;}try{if(x.kind==='Shopping'&&(act==='bought'||act==='boughtSelf')&&typeof stSet==='function')stSet(x.clientId,x.category,x.item,'Restocked','');if(x.kind==='Maintenance'&&act==='done'&&typeof mtSet==='function')mtSet(x.clientId,x.category,x.item,'Done',p.cost||'','');}catch(e){}await spLoad();spRenderAll();} async function spRenderAll(){const sd=document.getElementById('spDash');if(sd)spPanel(sd,true,'');const sc=document.getElementById('spClient');if(sc)spPanel(sc,false,meId());} async function spDashBox(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!meId().startsWith('STAFF'))return;let b=document.getElementById('spDash');if(!b){b=document.createElement('div');b.id='spDash';const a=document.getElementById('stockDash')||document.getElementById('actCard');if(a)a.before(b);else tab.appendChild(b);}await spLoad();spPanel(b,true,'');} async function spClientBox(cid){const dash=document.getElementById('tabDashboard');if(!dash||!cid||String(cid).startsWith('STAFF'))return;let b=document.getElementById('spClient');if(!b){b=document.createElement('div');b.id='spClient';const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');dash.insertBefore(b,anchor||null);}await spLoad();spPanel(b,false,cid);} function spKindSwap(){const m=document.getElementById('spfKind')?.value==='Maintenance';const a=document.getElementById('spfShop'),b=document.getElementById('spfMaint');if(a)a.style.display=m?'none':'';if(b)b.style.display=m?'':'none';} function invLoad(force){if(force)invP=null;if(!invP){invP=Promise.all([fetchSheet('Stock Template').catch(()=>[]),fetchSheet('Stock').catch(()=>[])]).then(([t,l])=>{invTpl=t.map(r=>({cat:wsClean(r.c[0]?.v),item:wsClean(r.c[1]?.v),client:wsClean(r.c[2]?.v),unit:wsClean(r.c[3]?.v)||'unit',min:parseFloat(r.c[4]?.v)||0})).filter(x=>x.item&&x.item!=='Item');const cur={};l.forEach(r=>{const cid=wsClean(r.c[0]?.v),it=wsClean(r.c[2]?.v),q=r.c[8]?.v;if(!cid||cid==='ClientID'||!it||q===null||q===undefined||q==='')return;cur[cid+'|'+it.toLowerCase()]={q:parseFloat(q)||0,d:wsClean(r.c[4]?.f||r.c[4]?.v),by:wsClean(r.c[5]?.v)};});Object.keys(invCur).forEach(k=>{if(invCur[k]._l&&Date.now()-invCur[k]._l<90000)cur[k]=invCur[k];});invCur=cur;}).catch(()=>{if(!invTpl)invTpl=[];}).finally(()=>setTimeout(()=>{invP=null;},5000));}return invP;} function invItems(cid){return (invTpl||[]).filter(x=>x.client.toUpperCase()==='ALL'||x.client.split(',').map(s=>s.trim()).includes(cid));} function invQ(cid,it){return invCur[cid+'|'+it.toLowerCase()];} function invSt(cid,x){const c=invQ(cid,x.item);if(!c)return 'NEW';if(c.q<=0)return 'OUT';if(x.min&&c.q<x.min)return 'LOW';return 'OK';} function invLow(cid){return invItems(cid).filter(x=>['LOW','OUT'].includes(invSt(cid,x)));} function invSet(cid,x,q,job){q=Math.max(0,Math.round(q*100)/100);const me=meId()||'Client';invCur[cid+'|'+x.item.toLowerCase()]={q,d:formatDateTimeStamp(),by:me,_l:Date.now()};const s=invSt(cid,x);postNoWait({sheet:'Stock',row:[cid,x.cat,x.item,s==='OK'?'OK':s==='LOW'?'Low':'Out',formatDateTimeStamp(),me,job||'','',q]});} function invChip(s){return `<span style="background:${INV_C[s]};color:#fff;font-size:0.58rem;letter-spacing:0.1em;padding:0.15rem 0.45rem;">${s==='NEW'?'NOT COUNTED':s}</span>`;} async function invShow(cid,job){invOpenC={cid,job:job&&job!=='STOCK'?job:''};let m=document.getElementById('invModal');if(!m){m=document.createElement('div');m.id='invModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:600;display:flex;align-items:flex-end;justify-content:center;';m.innerHTML='<div style="background:#FAF8F5;width:100%;max-width:720px;max-height:92dvh;overflow-y:auto;padding:1rem;border-radius:6px 6px 0 0;position:relative;font-family:Georgia,serif;"><button onclick="invClose()" style="position:absolute;top:0.7rem;right:0.8rem;background:transparent;border:none;font-size:1.2rem;color:#999;cursor:pointer;">&#10005;</button><div style="font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.7rem;">INVENTORY</div><div id="invBody"></div><button class="btn" style="margin-top:0.8rem;" onclick="invClose()">SAVE &amp; CLOSE</button></div>';m.addEventListener('click',e=>{if(e.target===m)invClose();});document.body.appendChild(m);}m.style.display='flex';document.getElementById('invBody').innerHTML='<div class="empty-state">Loading...</div>';await invLoad(true);invRender();} function invClose(){const m=document.getElementById('invModal');if(m)m.style.display='none';invOpenC=null;invRefresh();} function invRender(){const b=document.getElementById('invBody');if(!b||!invOpenC)return;const cid=invOpenC.cid;const items=invItems(cid);const low=invLow(cid);const bt='border:1px solid #DDD5C7;background:#fff;width:2rem;height:2rem;font-size:1rem;cursor:pointer;font-family:Georgia,serif;';let h=`<div style="display:flex;align-items:center;gap:0.6rem;margin-bottom:0.4rem;">${calAvatar(cid,36)}<div style="font-size:0.9rem;">${staffEsc(CLIENT_NAMES[cid]||cid)}</div></div><div style="font-size:0.75rem;color:${low.length?'#8a6a3d':'#2E7D32'};margin-bottom:0.4rem;">${low.length?low.length+' running low or out':'Everything above the minimum'}</div>`;[...new Set(items.map(x=>x.cat))].forEach(c=>{h+=`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;margin:0.9rem 0 0.3rem;">${staffEsc(c||'OTHER').toUpperCase()}</div>`;items.forEach((x,i)=>{if(x.cat!==c)return;const s=invSt(cid,x),cu=invQ(cid,x.item);const need=Math.max(1,Math.ceil((x.min||1)-(cu?cu.q:0)));h+=`<div style="padding:0.5rem 0;border-bottom:1px solid #EEE9E1;"><div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;"><div style="flex:1;min-width:0;font-size:0.84rem;">${staffEsc(x.item)} ${invChip(s)}<div style="font-size:0.68rem;color:#999;">${x.min?'min '+x.min+' '+staffEsc(x.unit)+' &middot; ':''}${cu?'counted '+staffEsc((cu.d||'').split(' ')[0])+(cu.by?' by '+staffEsc((typeof assigneeName==='function'&&assigneeName(cu.by))||cu.by):''):'not counted yet'}</div></div><div style="display:flex;align-items:center;gap:0.25rem;white-space:nowrap;"><button style="${bt}" onclick="invStep(${i},-1)">&minus;</button><input type="number" min="0" value="${cu?cu.q:''}" placeholder="0" onchange="invType(${i},this.value)" style="width:3.2rem;height:2rem;text-align:center;border:1px solid #DDD5C7;margin:0;padding:0;"><button style="${bt}" onclick="invStep(${i},1)">+</button><span style="font-size:0.7rem;color:#8a8a8a;width:2.6rem;">${staffEsc(x.unit)}</span></div></div>${['LOW','OUT'].includes(s)?`<button class="btn btn-sm" id="invAdd${i}" style="width:auto;margin-top:0.35rem;background:transparent;color:#8a6a3d;border:1px solid #D4A574;" onclick="invToShop(${i},${need})">+ SHOPPING LIST (${need} ${staffEsc(x.unit)})</button>`:''}</div>`;});});b.innerHTML=items.length?h:'<div class="empty-state">No inventory items for this client yet. Add them in the Stock Template sheet.</div>';} function invStep(i,d){const cid=invOpenC.cid;const x=invItems(cid)[i];if(!x)return;const cu=invQ(cid,x.item);invSet(cid,x,(cu?cu.q:0)+d,invOpenC.job);invRender();} function invType(i,v){const cid=invOpenC.cid;const x=invItems(cid)[i];if(!x)return;const n=parseFloat(v);if(isNaN(n))return;invSet(cid,x,n,invOpenC.job);invRender();} async function invToShop(i,n){const cid=invOpenC.cid;const x=invItems(cid)[i];if(!x)return;const pkS=itPackMul(cid,x,'pack');const q=prompt('Add "'+x.item+'" to the shopping list. Quantity ('+(pkS>1?'packs of '+pkS:x.unit)+'):',String(pkS>1?Math.max(1,Math.ceil(n/pkS)):n));if(q===null)return;const b=document.getElementById('invAdd'+i);if(b){b.disabled=true;b.textContent='ADDING...';}try{const j=await xeroCall('supplyAdd',{item:{clientId:cid,kind:'Shopping',item:x.item,category:x.cat,qty:q,unit:pkS>1?'pack':x.unit,note:'From inventory'}});if(b)b.textContent=j&&j.success?'ADDED TO SHOPPING LIST':'COULD NOT ADD';if(typeof spLoad==='function')spLoad().then(()=>typeof spRenderAll==='function'&&spRenderAll());}catch(e){if(b){b.disabled=false;b.textContent='TRY AGAIN';}}} async function invDash(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!meId().startsWith('STAFF'))return;await invLoad();let box=document.getElementById('invDash');if(!box){box=document.createElement('div');box.id='invDash';const a=document.getElementById('spDash')||document.getElementById('actCard');if(a)a.before(box);else tab.appendChild(box);}const al=staffAllowed();const cids=Object.keys(CLIENT_NAMES).filter(c=>!c.startsWith('STAFF')&&invItems(c).length&&(!al||al.includes(c)));if(!cids.length){box.innerHTML='';return;}box.innerHTML='<div class="section-title">INVENTORY</div>'+cids.map(c=>{const lo=invLow(c);return `<div onclick="invShow('${c}','STOCK')" style="display:flex;align-items:center;gap:0.7rem;margin:0 1rem 0.5rem;padding:0.7rem;background:#fff;border:1px solid ${lo.length?'#E8A000':'#E3DED4'};cursor:pointer;">${calAvatar(c,36)}<div style="flex:1;"><div style="font-size:0.85rem;">${staffEsc(CLIENT_NAMES[c]||c)}</div><div style="font-size:0.72rem;color:${lo.length?'#8a6a3d':'#2E7D32'};">${lo.length?lo.length+' low: '+staffEsc(lo.map(x=>x.item).join(', ')):'All above minimum'}</div></div><span style="font-size:0.7rem;color:#999;">COUNT &#8250;</span></div>`;}).join('');} async function invClientBox(cid){const dash=document.getElementById('tabDashboard');if(!dash||!cid||String(cid).startsWith('STAFF'))return;await invLoad();const items=invItems(cid);let box=document.getElementById('invClient');if(!items.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='invClient';const sp=document.getElementById('spClient');const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');if(sp)sp.before(box);else dash.insertBefore(box,anchor||null);}const lo=invLow(cid);box.innerHTML=`<div class="section-title">YOUR INVENTORY</div><div style="margin:0 1rem 1rem;padding:0.8rem;background:#fff;border:1px solid #E3DED4;font-size:0.8rem;line-height:1.7;">${lo.length?`<div style="color:#8a6a3d;"><b>Running low (${lo.length}):</b> ${lo.map(x=>staffEsc(x.item)+' ('+((invQ(cid,x.item)||{}).q||0)+' '+staffEsc(x.unit)+')').join(', ')}</div>`:'<div style="color:#2E7D32;">Everything is above the minimum.</div>'}<details style="margin-top:0.4rem;"><summary style="cursor:pointer;color:#8a6a3d;">See full inventory</summary>${items.map(x=>{const cu=invQ(cid,x.item);return `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F0ECE4;padding:0.25rem 0;"><span>${staffEsc(x.item)}</span><span>${cu?cu.q+' '+staffEsc(x.unit):'-'} ${invChip(invSt(cid,x))}</span></div>`;}).join('')}</details></div>`;} function invRefresh(){invDash();if(typeof renderStaffRequestsFromCache==='function')renderStaffRequestsFromCache();if(typeof renderCalDayDetail==='function')renderCalDayDetail();} function invLast(cid){let best=null,bt=0;invItems(cid).forEach(x=>{const c=invQ(cid,x.item);if(c&&c.d){const t=typeof sortKeyDate==='function'?sortKeyDate(c.d):0;if(!best||t>bt){best=c;bt=t;}}});return best?String(best.d).split(' ')[0]+(best.by?' by '+((typeof assigneeName==='function'&&assigneeName(best.by))||best.by):''):'';} function invNone(cid){return !invItems(cid).some(x=>invQ(cid,x.item));} async function invMail(cid){const b=document.getElementById('invMail');if(b){b.disabled=true;b.textContent='SENDING...';}let j=null;try{j=await xeroCall('invReport',{clientId:cid});}catch(e){}if(b){b.disabled=false;b.textContent=j&&j.success?'REPORT SENT ✓':'EMAIL REPORT TO CLIENT';}if(!j||!j.success)alert((j&&j.error)||'Could not send the report.');return j&&j.success;} async function linLoad(){try{const j=await xeroCall('linenList');if(j&&j.success)linData={items:j.items||[],state:j.state||{}};}catch(e){}} function linItems(cid){return linData.items.filter(x=>x.clientId===cid);} function linGet(cid,x){const k=cid+'|'+x.item.toLowerCase();if(linCid===cid&&linEdit[k])return linEdit[k];const s=linData.state[k];return s?{clean:s.clean,use:s.use,laundry:s.laundry,damaged:s.damaged}:{clean:x.total,use:0,laundry:0,damaged:0};} function linLast(cid){let b=null;linItems(cid).forEach(x=>{const s=linData.state[cid+'|'+x.item.toLowerCase()];if(s&&s.d&&(!b||sortKeyDate(s.d)>sortKeyDate(b.d)))b=s;});return b?String(b.d).split(' ')[0]+(b.by?' by '+b.by:''):'';} function linSum(cid){const it=linItems(cid);const bed=it.filter(x=>/bed/i.test(x.group)&&x.k1>0);let cleanSets=null,useSets=null,target=0;bed.forEach(x=>{const s=linGet(cid,x);const c=Math.floor(s.clean/x.k1),u=Math.floor(s.use/x.k1),t=Math.floor(x.total/x.k1);cleanSets=cleanSets===null?c:Math.min(cleanSets,c);useSets=useSets===null?u:Math.min(useSets,u);target=Math.max(target,t);});const short=bed.filter(x=>x.total<target*x.k1).map(x=>(target*x.k1-x.total)+' '+x.item);const ready=LIN_K.map(([k,l])=>{const miss=it.filter(x=>x[k]>0&&linGet(cid,x).clean<x[k]).map(x=>x.item+' (need '+x[k]+', clean '+linGet(cid,x).clean+')');return {l,ok:!miss.length,miss};});const dmg=it.filter(x=>linGet(cid,x).damaged>0).map(x=>linGet(cid,x).damaged+' '+x.item);const lau=it.reduce((a,x)=>a+linGet(cid,x).laundry,0);return {cleanSets:cleanSets||0,useSets:useSets||0,target,short,ready,dmg,lau,hasBed:bed.length>0};} function linSumHtml(cid){const s=linSum(cid);const lu=linLast(cid);return `${lu?`<div style="font-size:0.7rem;color:#8a8a8a;">Last updated: ${staffEsc(lu)}</div>`:'<div style="font-size:0.7rem;color:#8a8a8a;">Not updated yet</div>'}${s.hasBed?`<div style="margin-top:0.3rem;"><b>${s.cleanSets}</b> clean bed set${s.cleanSets===1?'':'s'} &middot; ${s.useSets} in use${s.lau?' &middot; '+s.lau+' pieces in laundry':''}</div>`:''}${s.short.length?`<div style="color:#8a6a3d;">&#9888; To complete ${s.target} sets: missing ${staffEsc(s.short.join(', '))}</div>`:''}<div style="margin-top:0.3rem;">Clean linen ready for: ${s.ready.map(r=>`<span style="color:${r.ok?'#2E7D32':'#c0392b'};">${r.ok?'&#10003;':'&#10007;'} ${r.l}</span>`).join(' &middot; ')}</div>${s.dmg.length?`<div style="color:#c0392b;">Damaged: ${staffEsc(s.dmg.join(', '))}</div>`:''}`;} async function linShow(cid){linCid=cid;linEdit={};linNote='';let m=document.getElementById('linModal');if(!m){m=document.createElement('div');m.id='linModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:600;display:flex;align-items:flex-end;justify-content:center;';m.innerHTML='<div style="background:#FAF8F5;width:100%;max-width:720px;max-height:92dvh;overflow-y:auto;padding:1rem;border-radius:6px 6px 0 0;position:relative;font-family:Georgia,serif;"><button onclick="linClose(false)" style="position:absolute;top:0.7rem;right:0.8rem;background:transparent;border:none;font-size:1.2rem;color:#999;cursor:pointer;">&#10005;</button><div style="font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.7rem;">LINEN &amp; TOWELS</div><div id="linBody"></div><button class="btn" id="linSaveBtn" style="margin-top:0.8rem;" onclick="linClose(true)">SAVE &amp; CLOSE</button></div>';document.body.appendChild(m);}m.style.display='flex';document.getElementById('linBody').innerHTML='<div class="empty-state">Loading...</div>';await linLoad();linRender();} function linRender(){const b=document.getElementById('linBody');if(!b||!linCid)return;const cid=linCid;const it=linItems(cid);const g='background:transparent;color:#8a6a3d;border:1px solid #D4A574;';const inp=(i,f,v)=>`<input type="number" min="0" value="${v}" onchange="linType(${i},'${f}',this.value)" style="width:3rem;height:1.9rem;text-align:center;border:1px solid #DDD5C7;margin:0;padding:0;">`;let h=`<div style="display:flex;align-items:center;gap:0.6rem;margin-bottom:0.4rem;">${calAvatar(cid,36)}<div style="font-size:0.9rem;">${staffEsc(CLIENT_NAMES[cid]||cid)}</div></div><div style="font-size:0.8rem;line-height:1.6;padding:0.6rem;background:#fff;border:1px solid #E3DED4;">${linSumHtml(cid)}</div><div style="margin:0.6rem 0;">${LIN_K.map(([k,l])=>`<button class="btn btn-sm" style="width:auto;margin:0.2rem 0.3rem 0 0;" onclick="linChange('${k}')">NEW GUEST: ${l.toUpperCase()}</button>`).join('')}<button class="btn btn-sm" style="width:auto;margin:0.2rem 0.3rem 0 0;${g}" onclick="linLaundryBack()">LAUNDRY BACK (ALL CLEAN)</button></div><div style="display:grid;grid-template-columns:1fr repeat(4,3.2rem);gap:0.3rem;font-size:0.58rem;letter-spacing:0.08em;color:#999;text-align:center;margin-top:0.6rem;"><span></span><span>CLEAN</span><span>IN USE</span><span>LAUNDRY</span><span>DAMAGED</span></div>`;[...new Set(it.map(x=>x.group))].forEach(gr=>{h+=`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;margin:0.8rem 0 0.2rem;">${staffEsc(gr).toUpperCase()}</div>`;it.forEach((x,i)=>{if(x.group!==gr)return;const s=linGet(cid,x);const sum=s.clean+s.use+s.laundry+s.damaged;h+=`<div style="display:grid;grid-template-columns:1fr repeat(4,3.2rem);gap:0.3rem;align-items:center;padding:0.3rem 0;border-bottom:1px solid #EEE9E1;"><div style="font-size:0.8rem;">${staffEsc(x.item)}<div style="font-size:0.66rem;color:${sum!==x.total?'#c0392b':'#999'};">${sum} of ${x.total}${sum!==x.total?' (check count)':''}</div></div>${inp(i,'clean',s.clean)}${inp(i,'use',s.use)}${inp(i,'laundry',s.laundry)}${inp(i,'damaged',s.damaged)}</div>`;});});b.innerHTML=it.length?h:'<div class="empty-state">No linen set up for this client yet. Add items in the Linen Template sheet.</div>';const sb=document.getElementById('linSaveBtn');if(sb)sb.style.display=it.length?'':'none';} function linPut(x,s){linEdit[linCid+'|'+x.item.toLowerCase()]=s;} function linType(i,f,v){const x=linItems(linCid)[i];if(!x)return;const s=Object.assign({},linGet(linCid,x));s[f]=Math.max(0,parseInt(v)||0);linPut(x,s);linRender();} function linChange(k){const it=linItems(linCid);const short=[];it.forEach(x=>{if(!/bed|towel/i.test(x.group))return;const s=Object.assign({},linGet(linCid,x));s.laundry+=s.use;s.use=0;const need=x[k]||0;const mv=Math.min(need,s.clean);s.clean-=mv;s.use+=mv;if(mv<need)short.push(x.item+' (missing '+(need-mv)+')');linPut(x,s);});linNote='New guest: '+LIN_K.find(z=>z[0]===k)[1];linRender();if(short.length)alert('Not enough clean: '+short.join(', '));} function linLaundryBack(){linItems(linCid).forEach(x=>{const s=Object.assign({},linGet(linCid,x));if(!s.laundry)return;s.clean+=s.laundry;s.laundry=0;linPut(x,s);});linNote=linNote||'Laundry back';linRender();} async function linClose(save){const m=document.getElementById('linModal');const cid=linCid;const ups=Object.keys(linEdit).map(k=>Object.assign({item:linItems(cid).find(x=>cid+'|'+x.item.toLowerCase()===k)?.item},linEdit[k])).filter(u=>u.item);if(!save&&ups.length&&!confirm('Close without saving your changes?'))return;if(save&&ups.length){const b=document.getElementById('linSaveBtn');if(b){b.disabled=true;b.textContent='SAVING...';}let j=null;try{j=await xeroCall('linenSave',{clientId:cid,updates:ups,note:linNote});}catch(e){}if(b){b.disabled=false;b.textContent='SAVE & CLOSE';}if(!j||!j.success){alert((j&&j.error)||'Could not save. Please try again.');return;}ups.forEach(u=>{linData.state[cid+'|'+u.item.toLowerCase()]={clean:u.clean,use:u.use,laundry:u.laundry,damaged:u.damaged,d:j.date,by:j.by};});}if(m)m.style.display='none';linCid=null;linEdit={};linDash();} async function linDash(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!meId().startsWith('STAFF'))return;if(!linData.items.length)await linLoad();let box=document.getElementById('linDash');if(!box){box=document.createElement('div');box.id='linDash';const a=document.getElementById('spDash')||document.getElementById('actCard');if(a)a.before(box);else tab.appendChild(box);}const cids=[...new Set(linData.items.map(x=>x.clientId))].filter(c=>CLIENT_NAMES[c]);if(!cids.length){box.innerHTML='';return;}box.innerHTML='<div class="section-title">LINEN &amp; TOWELS</div>'+cids.map(c=>`<div onclick="linShow('${c}')" style="display:flex;align-items:flex-start;gap:0.7rem;margin:0 1rem 0.5rem;padding:0.7rem;background:#fff;border:1px solid #E3DED4;cursor:pointer;">${calAvatar(c,36)}<div style="flex:1;font-size:0.76rem;line-height:1.5;"><div style="font-size:0.85rem;">${staffEsc(CLIENT_NAMES[c]||c)}</div>${linSumHtml(c)}</div><span style="font-size:0.7rem;color:#999;">OPEN &#8250;</span></div>`).join('');} async function linClientBox(cid){const dash=document.getElementById('tabDashboard');if(!dash||!cid||String(cid).startsWith('STAFF'))return;await linLoad();const it=linItems(cid);let box=document.getElementById('linClient');if(!it.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='linClient';const a=document.getElementById('spClient');const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');if(a)a.before(box);else dash.insertBefore(box,anchor||null);}box.innerHTML=`<div class="section-title">LINEN &amp; TOWELS</div><div style="margin:0 1rem 1rem;padding:0.8rem;background:#fff;border:1px solid #E3DED4;font-size:0.8rem;line-height:1.6;">${linSumHtml(cid)}<details style="margin-top:0.4rem;"><summary style="cursor:pointer;color:#8a6a3d;">See all items</summary>${it.map(x=>{const s=linGet(cid,x);return `<div style="border-bottom:1px solid #F0ECE4;padding:0.25rem 0;">${staffEsc(x.item)} <span style="color:#8a8a8a;font-size:0.72rem;">&middot; ${s.clean} clean &middot; ${s.use} in use &middot; ${s.laundry} laundry${s.damaged?' &middot; <span style="color:#c0392b;">'+s.damaged+' damaged</span>':''}</span></div>`;}).join('')}</details></div>`;} function lateToday(){const t=new Date();const ok=s=>{const m=String(s||'').match(/([0-9]{1,2})[/]([0-9]{1,2})[/]([0-9]{4})/);return m&&+m[1]===t.getDate()&&+m[2]===t.getMonth()+1&&+m[3]===t.getFullYear();};return (calAllAppts||[]).filter(a=>ok(a.Date)&&!/cancel|done|realizada|completed/i.test(String(a.Status||''))&&String(a.ClientID||'').trim()).sort((a,b)=>String(a.Time).localeCompare(String(b.Time)));} function lateBox(){const tab=document.getElementById('tabStaffDashboard');if(!tab||!meId().startsWith('STAFF'))return;let box=document.getElementById('lateBox');const list=lateToday();if(!list.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='lateBox';const a=document.getElementById('staffDashTitle');if(a)a.before(box);else tab.prepend(box);}window._lateList=list;box.innerHTML='<div class="section-title">TODAY</div>'+list.map((a,i)=>{const cid=String(a.ClientID).trim();return `<div style="display:flex;align-items:center;gap:0.7rem;margin:0 1rem 0.5rem;padding:0.7rem;background:#fff;border:1px solid #E3DED4;">${calAvatar(cid,34)}<div style="flex:1;font-size:0.8rem;"><div>${staffEsc(String(a.Time||'').slice(0,5))} &middot; ${staffEsc(CLIENT_NAMES[cid]||cid)}</div><div style="font-size:0.7rem;color:#8a8a8a;">${staffEsc(a.Type||'')}</div></div><button class="btn btn-sm" style="width:auto;margin:0;background:transparent;color:#8a6a3d;border:1px solid #D4A574;" onclick="lateSend(${i})">RUNNING LATE</button></div>`;}).join('');} async function lateSend(i){const a=(window._lateList||[])[i];if(!a)return;const cid=String(a.ClientID).trim();const was=String(a.Time||'').slice(0,5);const eta=(prompt('New arrival time for '+(CLIENT_NAMES[cid]||cid)+' (e.g. 10:45):','')||'').trim();if(!eta)return;const why=(prompt('Reason (optional, the client will see it):','')||'').trim();const me=((typeof assigneeName==='function'&&assigneeName(meId()))||(CLIENT_NAMES[meId()]||'PAL')).split(' ')[0];const first=String(CLIENT_NAMES[cid]||'').split(' ')[0]||'there';const msg='Just a quick heads-up: '+me+' is running a little late for today'+"'"+'s '+(a.Type||'service')+(was?' ('+was+')':'')+' and will arrive at around '+eta+'.'+(why?' Reason: '+why+'.':'')+' At PAL we value clear communication, so we will keep you updated and let you know the moment we arrive. Thank you so much for your understanding.';if(!confirm('Send this to '+first+'?'+String.fromCharCode(10,10)+msg))return;postNoWait({action:'sendNotification',target:'specific',clientId:cid,title:'PAL: running late, new arrival time '+eta,message:msg});postNoWait({sheet:'Messages',row:[cid,'PAL',msg,formatDateTimeStamp()]});alert('Sent! '+first+' will get an email now, and another one as soon as you check in.');} function shNum(v){return parseFloat(String(v||'').replace('$','').replace(',',''))||0;} function shMoney(n){return '$'+(Number(n)||0).toFixed(2);} function shEst(a){return a.reduce((t,x)=>t+shNum(x.price)*(parseFloat(x.qty)||1),0);} function shLine(x,staff,open){const q=x.qty?staffEsc(x.qty+' '+(x.unit||''))+' &middot; ':'';const p=shNum(x.price),n=parseFloat(x.qty)||1;const meta=[x.brand,x.category,x.location].filter(Boolean).map(staffEsc).join(' &middot; ');return `<div style="display:flex;justify-content:space-between;gap:0.5rem;padding:0.4rem 0;border-bottom:1px solid #F0ECE4;"><div style="min-width:0;"><div style="font-size:0.85rem;">${q}${staffEsc(x.item)}${open&&staff&&x.status==='Requested'?' <span style="font-size:0.58rem;color:#E8A000;letter-spacing:0.1em;">NEW</span>':''}</div>${meta?`<div style="font-size:0.7rem;color:#8a8a8a;">${meta}</div>`:''}${x.note?`<div style="font-size:0.7rem;color:#6b6b6b;">${staffEsc(x.note)}</div>`:''}</div><div style="white-space:nowrap;font-size:0.8rem;">${p?shMoney(p*n):''}${open?`<button onclick="shRemove('${x.id}',${staff})" title="Remove" style="margin-left:0.4rem;background:transparent;border:none;color:#999;cursor:pointer;font-size:0.9rem;">&#10005;</button>`:''}</div></div>`;} function shBlock(items,staff,showClient,open){const f=items[0],cid=f.clientId,est=shEst(items);const appr=items.some(x=>x.status==='Approved'),sent=items.some(x=>x.status==='Sent');const st=open?(appr?['PAL TO BUY','#2196F3']:sent?['SENT TO CLIENT','#8a6a3d']:['OPEN','#E8A000']):(SP_ST[f.status]||[f.status,'#999']);const unsent=items.filter(x=>x.status==='Requested').length;const g='background:transparent;color:#8a6a3d;border:1px solid #D4A574;';const b=(l,a,c)=>`<button class="btn btn-sm" style="width:auto;margin:0.35rem 0.3rem 0 0;${c||''}" onclick="shAct('${cid}','${a}')">${l}</button>`;let acts='';if(open){acts=staff?(unsent?b('SEND LIST TO CLIENT','listSend'):'')+b('I BOUGHT IT','listBought',unsent?g:'')+b('CANCEL LIST','listCancel',g):(appr?'':b('PAL, PLEASE BUY','listApprove'))+b('I BOUGHT IT','listBoughtSelf',appr?'':g)+b('CANCEL LIST','listCancel',g);}const spent=!open&&shNum(f.listTotal)?' &middot; spent '+shMoney(shNum(f.listTotal)):'';return `<div style="margin:0 1rem 0.6rem;padding:0.8rem;background:#fff;border:1px solid #E3DED4;border-left:3px solid ${st[1]};font-size:0.8rem;line-height:1.5;"><div style="display:flex;justify-content:space-between;gap:0.5rem;align-items:flex-start;"><div>${showClient?`<div style="font-size:0.7rem;color:#8a6a3d;">${staffEsc(CLIENT_NAMES[cid]||cid)}</div>`:''}<div style="font-size:0.9rem;">Shopping list &middot; ${staffEsc(String(f.requestedAt||'').split(' ')[0])}</div><div style="font-size:0.72rem;color:#8a8a8a;">${items.length} item${items.length>1?'s':''}${est?' &middot; est. '+shMoney(est):''}${spent}</div></div><span style="background:${st[1]};color:#fff;font-size:0.58rem;letter-spacing:0.1em;padding:0.15rem 0.45rem;white-space:nowrap;">${st[0]}</span></div><div style="margin-top:0.3rem;">${items.map(x=>shLine(x,staff,open)).join('')}</div>${open&&staff&&unsent&&(sent||appr)?`<div style="font-size:0.7rem;color:#E8A000;margin-top:0.3rem;">${unsent} new item(s) not sent to the client yet</div>`:''}${!open&&f.actionAt?`<div style="font-size:0.7rem;color:#8a8a8a;margin-top:0.3rem;">${staffEsc(f.status)} by ${staffEsc(f.actionBy)} &middot; ${staffEsc(f.actionAt)}</div>`:''}${acts}</div>`;} async function shAct(cid,act){const items=spItems.filter(x=>x.clientId===cid&&x.kind==='Shopping'&&spIsOpen(x.status));if(!items.length)return;const p={act,clientId:cid};const est=shEst(items);if(act==='listSend'&&!confirm('Send this shopping list ('+items.length+' items) to '+(CLIENT_NAMES[cid]||'the client')+' by email?'))return;if(act==='listApprove'&&!confirm('Ask PAL to buy this list?'))return;if(act==='listBoughtSelf'&&!confirm('Mark the whole list as bought by you?'))return;if(act==='listBought'){const c=prompt('Total spent (AUD). A reimbursement request will be sent to the client. Leave 0 if nothing to reimburse.',est?est.toFixed(2):'');if(c===null)return;p.cost=c;}if(act==='listCancel'){if(!confirm('Cancel the whole shopping list?'))return;p.note=prompt('Reason (optional):','')||'';}const j=await xeroCall('supplyAct',p);if(!j||!j.success){alert((j&&j.error)||'Error');return;}if(act==='listBought'||act==='listBoughtSelf'){try{await invLoad(true);items.forEach(x=>{const t=invItems(cid).find(t=>t.item.toLowerCase()===String(x.item).toLowerCase());if(t){const cu=invQ(cid,t.item);invSet(cid,t,(cu?cu.q:0)+(parseFloat(x.qty)||1)*itPackMul(cid,t,x.unit||''),'');}});}catch(e){}}if(act==='listSend')alert('Shopping list sent to the client.');await spLoad();spRenderAll();} async function shRemove(id,staff){const x=spItems.find(i=>i.id===id);if(!x||!confirm('Remove "'+x.item+'" from the list?'))return;const j=await xeroCall('supplyAct',{id,act:staff?'cancel':'decline',note:'Removed from list'});if(!j||!j.success){alert((j&&j.error)||'Error');return;}await spLoad();spRenderAll();} function shClose(cid,act){const num=k=>Number(String(k).replace(/[^0-9]/g,''))||0;const items=spItems.filter(x=>x.clientId===cid&&x.kind==='Shopping'&&spIsOpen(x.status)).sort((a,b)=>num(a.id)-num(b.id));if(!items.length)return;shC={cid,act,receiptUrl:'',gst:'',rtotal:'',store:'',rows:items.map(x=>({id:x.id,extra:false,bought:true,req:(x.qty?x.qty+' '+(x.unit||'')+' ':'')+x.item,item:x.item,qty:x.qty||'1',brand:x.brand||'',price:'',rname:'',category:x.category||''}))};let m=document.getElementById('shModal');if(!m){m=document.createElement('div');m.id='shModal';m.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:600;display:flex;align-items:flex-end;justify-content:center;';m.innerHTML='<div style="background:#FAF8F5;width:100%;max-width:720px;max-height:92dvh;overflow-y:auto;padding:1rem;border-radius:6px 6px 0 0;position:relative;font-family:Georgia,serif;"><button onclick="shCloseX()" style="position:absolute;top:0.7rem;right:0.8rem;background:transparent;border:none;font-size:1.2rem;color:#999;cursor:pointer;">&#10005;</button><div id="shBody"></div></div>';document.body.appendChild(m);}m.style.display='flex';shCRender();} function shCloseX(){const m=document.getElementById('shModal');if(m)m.style.display='none';shC=null;} function shCSet(i,k,v){if(!shC||!shC.rows[i])return;shC.rows[i][k]=v;if(k==='bought'||k==='price')shCTotal();} function shCSum(){return shC.rows.filter(r=>r.bought).reduce((t,r)=>t+shNum(r.price),0);} function shCTotal(){const e=document.getElementById('shTot');if(!e)return;const t=shCSum(),rt=shNum(shC.rtotal);e.innerHTML=`Total: <b>${shMoney(t)}</b>${rt?` &middot; receipt ${shMoney(rt)}${Math.abs(rt-t)>0.05?' <span style="color:#c0392b;">(check the prices)</span>':' &#10003;'}`:''}`;} function shCRender(){const b=document.getElementById('shBody');if(!b||!shC)return;const st='box-sizing:border-box;margin:0;padding:0.45rem;border:1px solid #DDD5C7;background:#fff;font-family:Georgia,serif;font-size:0.8rem;';const cats=typeof SP_CATS!=='undefined'?SP_CATS:['Other'];const row=(r,i)=>`<div style="padding:0.6rem 0;border-bottom:1px solid #EEE9E1;${r.bought?'':'opacity:0.55;'}"><div style="display:flex;align-items:center;gap:0.5rem;"><input type="checkbox" ${r.bought?'checked':''} onchange="shCSet(${i},'bought',this.checked);shCRender();" style="width:1.1rem;height:1.1rem;margin:0;">${r.extra?`<input value="${staffEsc(r.name)}" placeholder="Extra item" onchange="shCSet(${i},'name',this.value)" style="${st}flex:1;">`:`<div style="flex:1;font-size:0.85rem;">${staffEsc(r.req)}</div>`}${r.extra?`<span style="font-size:0.56rem;color:#2196F3;letter-spacing:0.1em;">EXTRA</span><button onclick="shC.rows.splice(${i},1);shCRender();" style="background:transparent;border:none;color:#999;cursor:pointer;">&#10005;</button>`:''}</div>${r.rname?`<div style="font-size:0.68rem;color:#8a8a8a;margin:0.2rem 0 0 1.6rem;">Receipt: ${staffEsc(r.rname)}</div>`:''}${r.bought?`<div style="display:flex;gap:0.35rem;margin:0.35rem 0 0 1.6rem;"><input value="${staffEsc(r.brand)}" placeholder="Brand" onchange="shCSet(${i},'brand',this.value)" style="${st}flex:2;min-width:0;"><input type="number" min="0" value="${staffEsc(r.qty)}" placeholder="Qty" onchange="shCSet(${i},'qty',this.value)" style="${st}flex:1;min-width:0;"><input type="number" min="0" step="0.01" value="${staffEsc(r.price)}" placeholder="$ Price" onchange="shCSet(${i},'price',this.value)" style="${st}flex:1.3;min-width:0;"></div>${r.extra?`<select onchange="shCSet(${i},'category',this.value)" style="${st}margin:0.35rem 0 0 1.6rem;">${cats.map(c=>`<option ${c===r.category?'selected':''}>${staffEsc(c)}</option>`).join('')}</select>`:''}`:''}</div>`;b.innerHTML=`<div style="font-size:0.75rem;letter-spacing:0.2em;margin-bottom:0.2rem;">CLOSE SHOPPING LIST</div><div style="font-size:0.8rem;color:#8a6a3d;margin-bottom:0.7rem;">${staffEsc(CLIENT_NAMES[shC.cid]||shC.cid)}</div><div style="background:#fff;border:1px solid #E3DED4;padding:0.7rem;margin-bottom:0.7rem;font-size:0.78rem;"><div style="margin-bottom:0.4rem;">Receipt photo: we read it and fill in the prices for you.</div><input type="file" id="shFile" accept="image/*" style="font-size:0.75rem;max-width:100%;"><button id="shRead" class="btn btn-sm" style="width:auto;margin:0.4rem 0 0;" onclick="shReadReceipt()">READ RECEIPT</button><div id="shRMsg" style="font-size:0.72rem;color:#8a8a8a;margin-top:0.3rem;">${shC.store?'Read from '+staffEsc(shC.store)+'. Please check the prices below.':shC.receiptUrl?'Receipt saved.':''}</div></div><div style="font-size:0.7rem;color:#8a8a8a;">Untick what was not bought. Correct brand, quantity and price if needed.</div>${shC.rows.map(row).join('')}<button class="btn btn-sm" style="width:auto;margin:0.6rem 0;background:transparent;color:#8a6a3d;border:1px solid #D4A574;" onclick="shC.rows.push({id:'',extra:true,bought:true,name:'',brand:'',qty:'1',price:'',category:'Other',rname:''});shCRender();">+ ADD EXTRA ITEM</button><div id="shTot" style="font-size:0.85rem;margin:0.3rem 0 0.6rem;"></div><button id="shOk" class="btn" onclick="shCConfirm()">CONFIRM &amp; CLOSE LIST</button>`;shCTotal();} async function shReadReceipt(){const f=document.getElementById('shFile')?.files?.[0];const msg=document.getElementById('shRMsg');if(!f){alert('Please choose or take a photo of the receipt first.');return;}const btn=document.getElementById('shRead');if(btn){btn.disabled=true;btn.textContent='READING...';}if(msg)msg.textContent='Reading the receipt, this can take up to 30 seconds...';let j=null;try{const b64=await new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const s=Math.min(1,1600/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',0.75).split(',')[1]);};img.onerror=()=>rej(new Error('Could not open this photo.'));img.src=URL.createObjectURL(f);});j=await xeroCall('supplyAct',{act:'listReceipt',clientId:shC.cid,image:b64,mime:'image/jpeg'});}catch(e){j={success:false,error:e.message};}if(!shC)return;if(j&&j.receiptUrl)shC.receiptUrl=j.receiptUrl;if(!j||!j.success){if(btn){btn.disabled=false;btn.textContent='READ RECEIPT';}if(msg)msg.textContent=((j&&j.error)||'Could not read the receipt.')+' You can fill in the prices by hand.';return;}const R=j.receipt||{};shC.gst=R.gst||'';shC.rtotal=R.total||'';shC.store=R.store||'receipt';const base=shC.rows.filter(r=>!r.extra);base.forEach(r=>{r.bought=false;r.price='';r.rname='';});shC.rows=base;(R.lines||[]).forEach(l=>{const r=base.find(x=>l.matchId&&x.id===l.matchId);if(r){if(r.bought){r.price=(shNum(r.price)+shNum(l.price)).toFixed(2);r.qty=String((parseFloat(r.qty)||0)+(parseFloat(l.qty)||1));r.rname+=', '+(l.name||'');}else{r.bought=true;r.price=shNum(l.price).toFixed(2);r.brand=l.brand||r.brand;r.qty=String(l.qty||r.qty);r.rname=l.name||'';}}else shC.rows.push({id:'',extra:true,bought:true,name:l.name||'',brand:l.brand||'',qty:String(l.qty||1),price:shNum(l.price).toFixed(2),category:'Other',rname:l.name||''});});shCRender();} async function shCConfirm(){if(!shC)return;const btn=document.getElementById('shOk');if(btn&&btn.disabled)return;const got=shC.rows.filter(r=>r.bought);if(!got.length&&!confirm('Nothing is ticked as bought. Close the list anyway?'))return;if(got.some(r=>!shNum(r.price))&&!confirm('Some bought items have no price. Close the list anyway?'))return;const t=shCSum();if(!confirm('Close this shopping list with a total of '+shMoney(t)+'?'+(shC.act==='listBought'&&t>0?' A reimbursement request will be sent to the client.':'')))return;if(btn){btn.disabled=true;btn.textContent='SAVING...';}const c=shC;let j=null;try{j=await xeroCall('supplyAct',{act:'listClose',clientId:c.cid,receiptUrl:c.receiptUrl,gst:c.gst,lines:c.rows.map(r=>({id:r.id,extra:r.extra,bought:r.bought,name:r.extra?r.name:r.rname,brand:r.brand,qty:r.qty,price:r.price,category:r.category,inv:r.inv||'',unit:r.unit||''}))});}catch(e){}if(!j||!j.success){if(btn){btn.disabled=false;btn.textContent='CONFIRM & CLOSE LIST';}alert((j&&j.error)||'Connection error. Please try again.');return;}try{await invLoad(true);c.rows.filter(r=>r.bought&&!r.extra).forEach(r=>{const t2=invItems(c.cid).find(t=>t.item.toLowerCase()===String(r.item).toLowerCase());if(t2){const cu=invQ(c.cid,t2.item);invSet(c.cid,t2,(cu?cu.q:0)+(parseFloat(r.qty)||1)*itPackMul(c.cid,t2,r.unit||((spItems||[]).find(z=>z.id===r.id)||{}).unit),'');}});}catch(e){}shCloseX();await spLoad();spRenderAll();} function invScanHtml(){const r=invScanRes;if(!r)return '';if(r.msg)return `<div style="margin-top:0.5rem;color:${r.err?'#c0392b':'#2E7D32'};">${staffEsc(r.msg)}</div>`;const p=r.p,cid=invOpenC.cid,items=invItems(cid);const st='box-sizing:border-box;margin:0 0 0.4rem;padding:0.45rem;border:1px solid #DDD5C7;background:#FAF8F5;font-family:Georgia,serif;font-size:0.8rem;width:100%;';const lab=t=>`<div style="font-size:0.6rem;letter-spacing:0.15em;color:#8a8a8a;margin-bottom:0.15rem;">${t}</div>`;const cats=typeof SP_CATS!=='undefined'?SP_CATS:['Other'];const units=typeof SP_UNITS!=='undefined'?SP_UNITS:['unit'];const sel=r.item;const isNew=sel==='__new';const cond=[p.level?'Level: '+p.level:'',p.expiry?'Exp. '+p.expiry:'',p.note||''].filter(Boolean).join(' · ');return `<div style="margin-top:0.6rem;padding-top:0.6rem;border-top:1px dashed #E3DED4;"><div style="font-size:0.88rem;">${staffEsc([p.brand,p.name,p.size].filter(Boolean).join(' '))}</div><div style="font-size:0.7rem;color:#8a8a8a;margin-bottom:0.5rem;">${staffEsc([p.category,p.unit].filter(Boolean).join(' · '))}${cond?' · '+staffEsc(cond):''}</div>${lab('INVENTORY ITEM')}<select id="isItem" style="${st}" onchange="invScanRes.item=this.value;document.getElementById('invScanR').innerHTML=invScanHtml();">${items.map(x=>`<option value="${staffEsc(x.item)}" ${x.item===sel?'selected':''}>${staffEsc(x.item)}</option>`).join('')}<option value="__new" ${isNew?'selected':''}>+ Add as a new item</option></select>${isNew?lab('NEW ITEM NAME')+`<input id="isName" value="${staffEsc(p.name||'')}" style="${st}">`+`<div style="display:flex;gap:0.4rem;"><div style="flex:1;">${lab('CATEGORY')}<select id="isCat" style="${st}">${cats.map(c=>`<option ${c===p.category?'selected':''}>${staffEsc(c)}</option>`).join('')}</select></div><div style="flex:1;">${lab('UNIT')}<select id="isUnit" style="${st}">${units.map(u=>`<option ${u===p.unit?'selected':''}>${u}</option>`).join('')}</select></div><div style="flex:1;">${lab('MINIMUM')}<input id="isMin" type="number" min="0" placeholder="e.g. 2" style="${st}"></div></div>`:''}${lab('QUANTITY IN STOCK')}<input id="isQty" type="number" min="0" value="${staffEsc(p.count===undefined?'':p.count)}" style="${st}">${lab('CONDITION (OPTIONAL)')}<input id="isNote" value="${staffEsc(cond)}" placeholder="e.g. Half full, Exp. 03/2027" style="${st}"><button id="isSave" class="btn btn-sm" style="width:auto;margin:0.2rem 0.4rem 0 0;" onclick="invScanSave()">SAVE</button><button class="btn btn-sm" style="width:auto;margin:0.2rem 0 0;background:transparent;color:#8a6a3d;border:1px solid #D4A574;" onclick="invScanRes=null;document.getElementById('invScanR').innerHTML='';">CANCEL</button></div>`;} async function invScanGo(inp){const f=inp.files&&inp.files[0];inp.value='';if(!f||!invOpenC)return;const b=document.getElementById('invScanB');const out=document.getElementById('invScanR');if(b){b.disabled=true;b.textContent='READING...';}if(out)out.innerHTML='<div style="margin-top:0.5rem;color:#8a8a8a;">Identifying the product, this can take up to 20 seconds...</div>';let j=null;try{const b64=await new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const s=Math.min(1,1200/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',0.75).split(',')[1]);};img.onerror=()=>rej(new Error('Could not open this photo.'));img.src=URL.createObjectURL(f);});j=await xeroCall('supplyAct',{act:'listInvScan',clientId:invOpenC.cid,image:b64,mime:'image/jpeg'});}catch(e){j={success:false,error:e.message};}if(b){b.disabled=false;b.innerHTML='&#128247; SCAN PRODUCT';}if(!invOpenC)return;if(!j||!j.success){invScanRes={msg:((j&&j.error)||'Could not read the photo.')+' Please try again.',err:true};}else{const p=j.product||{};const ex=invItems(invOpenC.cid).find(x=>x.item===p.matchItem);invScanRes={p,item:ex?ex.item:'__new'};}const r=document.getElementById('invScanR');if(r)r.innerHTML=invScanHtml();} async function invScanSave(){const r=invScanRes;if(!r||!r.p||!invOpenC)return;const btn=document.getElementById('isSave');if(btn&&btn.disabled)return;const cid=invOpenC.cid;const v=id=>(document.getElementById(id)?.value||'').trim();const qty=parseFloat(v('isQty'));if(isNaN(qty)){alert('Please enter the quantity in stock.');return;}const note=v('isNote').slice(0,120);let name=r.item;if(btn){btn.disabled=true;btn.textContent='SAVING...';}try{if(r.item==='__new'){name=v('isName');if(!name){alert('Please enter the item name.');if(btn){btn.disabled=false;btn.textContent='SAVE';}return;}const j=await xeroCall('supplyAct',{act:'listInvAdd',clientId:cid,item:{item:name,cat:v('isCat'),unit:v('isUnit'),min:v('isMin')}});if(!j||!j.success)throw new Error((j&&j.error)||'Could not add the item.');await invLoad(true);}const x=invItems(cid).find(t=>t.item.toLowerCase()===name.toLowerCase());if(!x)throw new Error('Item not found. Please try again.');const q=Math.max(0,Math.round(qty*100)/100);const me=meId()||'';invCur[cid+'|'+x.item.toLowerCase()]={q,d:formatDateTimeStamp(),by:me,_l:Date.now()};const s=invSt(cid,x);postNoWait({sheet:'Stock',row:[cid,x.cat,x.item,s==='OK'?'OK':s==='LOW'?'Low':'Out',formatDateTimeStamp(),me,invOpenC.job||'',note,q]});invDirty=true;invScanRes={msg:'Saved: '+x.item+' = '+q+' '+x.unit+'. Scan the next product.'};}catch(e){invScanRes.msg=null;alert(e.message);if(btn){btn.disabled=false;btn.textContent='SAVE';}return;}const sc=document.getElementById('invScan');if(sc)sc.remove();invRender();} function mtDiagCard(d){if(!d||!d.title)return '';const uc={Urgent:'#c0392b',Soon:'#E8A000','Can wait':'#2E7D32'}[d.urgency]||'#8a8a8a';const ul=a=>(a||[]).length?'<ul style="margin:0.15rem 0 0.3rem 1.1rem;padding:0;">'+a.map(x=>'<li>'+staffEsc(x)+'</li>').join('')+'</ul>':'';return `<div style="background:#FAF8F5;border:1px solid #E3DED4;padding:0.6rem;margin:0.4rem 0;font-size:0.76rem;line-height:1.5;"><div style="font-size:0.6rem;letter-spacing:0.15em;color:#8a6a3d;">AI ASSESSMENT${d.confidence?' &middot; '+staffEsc(d.confidence)+' CONFIDENCE':''}</div><div style="font-size:0.88rem;margin:0.2rem 0;">${staffEsc(d.title)}${d.urgency?` <span style="background:${uc};color:#fff;font-size:0.56rem;letter-spacing:0.1em;padding:0.1rem 0.4rem;">${staffEsc(String(d.urgency).toUpperCase())}</span>`:''}</div>${(d.causes||[]).length?'<div>Likely causes:</div>'+ul(d.causes):''}${(d.actions||[]).length?'<div>Recommended next steps:</div>'+ul(d.actions):''}${d.trade?`<div>Who to call: <b>${staffEsc(d.trade)}</b></div>`:''}${Number(d.costMax)>0?`<div>Typical cost: $${Math.round(Number(d.costMin)||0)} to $${Math.round(Number(d.costMax))} <span style="color:#8a8a8a;">(estimate, confirm with a quote)</span></div>`:''}${d.safety?`<div style="color:#c0392b;">Safety: ${staffEsc(d.safety)}</div>`:''}<div style="font-size:0.66rem;color:#999;margin-top:0.3rem;">AI suggestion based on a photo, not a professional assessment.</div></div>`;} function spForm2(cid,staff,k){const c=cid||'All';const f=document.getElementById('spForm'+k+c),o=document.getElementById('spForm'+(k==='S'?'M':'S')+c);if(!f)return;if(o)o.innerHTML='';if(f.innerHTML){f.innerHTML='';return;}spmDiag=null;const n=(typeof CLIENT_NAMES==='object'&&CLIENT_NAMES)||{};const st='display:block;width:100%;box-sizing:border-box;margin:0 0 0.5rem;padding:0.55rem;border:1px solid #DDD5C7;background:#FAF8F5;font-family:Georgia,serif;font-size:0.85rem;';const lab=t=>`<div style="font-size:0.62rem;letter-spacing:0.15em;color:#8a8a8a;margin-bottom:0.2rem;">${t}</div>`;const inp=(id,l,ph,ty)=>lab(l)+`<input id="${id}" type="${ty||'text'}" placeholder="${ph}" style="${st}">`;const sel=(id,l,arr,first)=>lab(l)+`<select id="${id}" style="${st}">${first?`<option value="">${first}</option>`:''}${arr.map(x=>`<option value="${x}">${staffEsc(x)}</option>`).join('')}</select>`;const cl=staff&&!cid?sel('spfClient','CLIENT',Object.keys(n).filter(x=>/^C[0-9]+$/.test(x)),''):'';let body;if(k==='S'){body=`<input type="hidden" id="spfKind" value="Shopping">${inp('spfItem','ITEM *','e.g. Toilet paper, Dishwasher tablets')}${lab('QUANTITY')}<div style="display:flex;gap:0.5rem;"><input id="spfQty" type="number" min="0" step="1" placeholder="Qty" style="${st}flex:1;"><select id="spfUnit" style="${st}flex:1;">${SP_UNITS.map(u=>`<option>${u}</option>`).join('')}</select></div>${sel('spfCat','CATEGORY',typeof SP_CATS!=='undefined'?SP_CATS:['Other'],'Select a category')}${inp('spfLoc','WHERE TO BUY','e.g. Coles, Woolworths, Bunnings')}${inp('spfBrand','BRAND','Optional, e.g. Windex, Tim Tam')}${inp('spfNote','NOTE','Optional, e.g. size or preference')}`;}else{body=`<input type="hidden" id="spfKind" value="Maintenance"><div style="background:#fff;border:1px dashed #D4A574;padding:0.6rem;margin-bottom:0.6rem;"><input type="file" id="spmPhoto" accept="image/*" capture="environment" style="display:none" onchange="mtDiagGo(this,'${cid||''}')"><input id="spmHint" type="text" placeholder="Optional: what is happening? e.g. leaking under the sink" style="${st}"><button id="spmDiagB" class="btn btn-sm" style="width:auto;margin:0;" onclick="document.getElementById('spmPhoto').click()">&#128247; DIAGNOSE WITH PHOTO</button><div id="spmDiagBox"></div></div>${inp('spmItem','WHAT NEEDS ATTENTION *','e.g. Leaking tap, Smoke alarm battery')}${sel('spmCat','CATEGORY',MT_CATS,'Select a category')}${inp('spmLoc','WHERE IN THE PROPERTY','e.g. Main bathroom, Kitchen')}${inp('spmNote','DESCRIPTION OF THE ISSUE','What is happening?')}${staff?inp('spmSup','SUPPLIER (OPTIONAL)','e.g. Joe Plumbing')+inp('spmQuote','QUOTE / BUDGET (OPTIONAL, AUD)','e.g. 180','number'):''}`;}f.innerHTML=`<div style="margin:0 1rem 1rem;padding:0.9rem;background:#fff;border:1px solid #E3DED4;max-width:520px;">${cl}${body}<button id="spfSave" class="btn btn-sm" style="width:auto;margin-top:0.3rem;" onclick="spAddSave('${cid||''}')">SAVE</button></div>`;} async function mtDiagGo(inp,cid){const f=inp.files&&inp.files[0];inp.value='';if(!f)return;const who=cid||(document.getElementById('spfClient')?.value||'');const b=document.getElementById('spmDiagB'),box=document.getElementById('spmDiagBox');if(b){b.disabled=true;b.textContent='ANALYSING...';}if(box)box.innerHTML='<div style="font-size:0.75rem;color:#8a8a8a;margin-top:0.4rem;">Looking at the photo, this can take up to 30 seconds...</div>';let j=null;try{const b64=await new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const s=Math.min(1,1400/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',0.75).split(',')[1]);};img.onerror=()=>rej(new Error('Could not open this photo.'));img.src=URL.createObjectURL(f);});j=await xeroCall('supplyAct',{act:'maintScan',clientId:who,image:b64,mime:'image/jpeg',hint:(document.getElementById('spmHint')?.value||'').trim()});}catch(e){j={success:false,error:e.message};}if(b){b.disabled=false;b.innerHTML='&#128247; DIAGNOSE WITH PHOTO';}if(!document.getElementById('spmItem'))return;if(!j||!j.success){if(box)box.innerHTML=`<div style="font-size:0.75rem;color:#c0392b;margin-top:0.4rem;">${staffEsc((j&&j.error)||'Could not analyse the photo.')} You can fill in the form by hand.</div>`;spmDiag=j&&j.photoUrl?{photo:j.photoUrl}:null;return;}const d=j.diag||{};spmDiag=Object.assign({},d,{photo:j.photoUrl||''});const set=(id,v)=>{const e=document.getElementById(id);if(e&&v&&!e.value.trim())e.value=v;};set('spmItem',d.title);set('spmLoc',d.location);set('spmNote',d.description);const cs=document.getElementById('spmCat');if(cs&&d.category&&MT_CATS.includes(d.category)&&!cs.value)cs.value=d.category;if(box)box.innerHTML=mtDiagCard(d);} function pcLoad(f){if(f)pcP=null;if(!pcP)pcP=xeroCall('supplyAct',{act:'maintScan',pc:'get'}).then(j=>{if(j&&j.success)pcData=j;}).catch(()=>{}).finally(()=>setTimeout(()=>{pcP=null;},4000));return pcP;} function pcRecs(cid){return ((pcData&&pcData.records)||[]).filter(r=>!cid||r.clientId===cid);} function pcItems(cid){return ((pcData&&pcData.items)||[]).filter(x=>x.clientId===cid);} function pcN(id){return (typeof CLIENT_NAMES==='object'&&CLIENT_NAMES&&CLIENT_NAMES[id])||id;} function pcNum(k){return Number(String(k).replace(/[^0-9]/g,''))||0;} function pcPrice(cid,item){const p=(pcData&&pcData.prices)||{},k=String(item).toLowerCase().trim();if(p[cid+'|'+k]!==undefined)return p[cid+'|'+k];let b=null;Object.keys(p).forEach(x=>{if(x.indexOf(cid+'|')!==0)return;const n=x.slice(cid.length+1);if(n.length>2&&(n.includes(k)||k.includes(n)))b=p[x];});return b;} function pcClaim(co){const p=String(co||'').split('/');if(p.length<3)return null;const d=new Date(+p[2],+p[1]-1,+p[0]);d.setDate(d.getDate()+14);return {d:String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear(),left:Math.ceil((d-new Date())/864e5)};} function pcLab(t){return `<div style="font-size:0.62rem;letter-spacing:0.15em;color:#8a8a8a;margin-bottom:0.2rem;">${t}</div>`;} function pcBtn(l,fn,g,ex){return `<button class="btn btn-sm" style="width:auto;margin:0 0.4rem 0.4rem 0;${g?PC_G:''}${ex||''}" onclick="${fn}">${l}</button>`;} function pcChip(t,c){return `<span style="background:${c};color:#fff;font-size:0.56rem;letter-spacing:0.1em;padding:0.12rem 0.45rem;">${t}</span>`;} function pcTog(id){const h=document.getElementById(id);if(h)h.style.display=h.style.display==='none'?'':'none';} function pcRender(cid,staff){const c=cid||'All';const box=document.getElementById('pcBox'+c);if(!box)return;box.dataset.cid=cid||'';box.dataset.staff=staff?'1':'';if(!pcData){box.innerHTML='';return;}const recs=pcRecs(cid).sort((a,b)=>pcNum(b.id)-pcNum(a.id));if(!staff&&!recs.length&&!pcItems(cid).length){box.innerHTML='';return;}const pcAct=r=>(r.type==='Damage'&&r.status==='Open')||(staff&&r.type==='Stay'&&r.status!=='Cancelled'&&typeof pcStayActive==='function'&&pcStayActive(r));const open=recs.filter(pcAct);const hist=recs.filter(r=>!pcAct(r)&&r.status!=='Cancelled').slice(0,30);const a=cid||'';const keep=document.getElementById('pcForm'+c);box.innerHTML=`<div class="section-title">PROPERTY CARE</div>`+(open.length?open.map(r=>pcCard(r,staff,!cid)).join(''):'<div class="empty-state">No open damage.</div>')+`<div style="margin:0.4rem 1rem 0.6rem;">${staff?pcBtn('+ GUEST STAY',`pcForm('${a}','stay')`)+pcBtn('+ CONDITION CHECK',`pcForm('${a}','check')`):''}${pcBtn('+ DAMAGE',`pcForm('${a}','damage')`)}${hist.length?pcBtn('HISTORY ('+hist.length+')',`pcTog('pcHist${c}')`,1):''}</div><div id="pcForm${c}"></div><div id="pcHist${c}" style="display:none;">${hist.map(r=>pcCard(r,staff,!cid)).join('')}</div>`;if(keep&&keep.innerHTML){const n=document.getElementById('pcForm'+c);if(n)n.replaceWith(keep);}}
