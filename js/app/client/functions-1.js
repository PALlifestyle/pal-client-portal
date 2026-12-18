/* PAL app · client side: services, requests, schedule, security
   Function definitions only: nothing runs here. Any order is fine. */

/* ===== start ===== */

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

// ── AVATAR HELPERS ────────────────────────────────────────────────
function setClientAvatar(src) {
  const img = document.getElementById('profileAvatarImg');
  const ph  = document.getElementById('profileAvatarPlaceholder');
  img.src = src; img.style.display = 'block'; ph.style.display = 'none';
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

// ── LOAD DASHBOARD ────────────────────────────────────────────────
function loadDashboard(clientId) {
  loadPayments(clientId);
  loadServices(clientId);
  loadJourney(clientId);
  loadFeedbackHistory(clientId);
  loadStaffProfileForClient();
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

// ── FEEDBACK ──────────────────────────────────────────────────────
function loadFeedbackServiceOptions() {
  const sel = document.getElementById('dashFeedbackService');
  sel.innerHTML = '<option value="">Select a service...</option>';
  clientServices.forEach(s => {
    const o = document.createElement('option');
    o.value = s.id; o.textContent = s.name; sel.appendChild(o);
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
} async function loadMessages(clientId) {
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
} async function submitRequest(){const clientId=sessionStorage.getItem('clientId');const text=document.getElementById('requestText').value.trim();const priority=document.getElementById('requestPriority').value;const dtRaw=document.getElementById('requestDateTime').value;const location=document.getElementById('requestLocation').value.trim();const successEl=document.getElementById('requestSuccess');const errorEl=document.getElementById('requestError');errorEl.textContent='';successEl.textContent='';const details=text.replace(/^Service:.*$/m,'').trim();if(details.length<10){errorEl.textContent='Please describe what you need, with any instructions or details.';return;}if(!dtRaw){errorEl.textContent='Please choose your preferred date and time.';return;}if(new Date(dtRaw)<new Date()){errorEl.textContent='Please choose a date and time in the future.';return;}if(!location){errorEl.textContent='Please add the location.';return;}const parts=dtRaw.split('T');const requestedFor=parts[0].split('-').reverse().join('/')+' '+parts[1];successEl.textContent='Submitting...';const requestId='R'+Date.now();try{await fetch(SCRIPT_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'application/json'},body:JSON.stringify({sheet:'Requests',row:[requestId,clientId,text,priority,formatDateTimeStamp(),'New',requestedFor,location]})});successEl.textContent='Request submitted!';document.getElementById('requestText').value='';document.getElementById('requestDateTime').value='';document.getElementById('requestLocation').value='';setTimeout(()=>{successEl.textContent='';loadRequestHistory(clientId);},2000);}catch(e){errorEl.textContent='Error submitting.';successEl.textContent='';}} async function submitRequestOld() {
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

// ── NOTIFICATIONS ─────────────────────────────────────────────────
function toggleNotifClientSelect() {
  const val = document.getElementById('notifTarget').value;
  document.getElementById('notifSpecificWrap').classList.toggle('hidden', val !== 'specific');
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
} async function fillRequestServiceSelect(preselect){const sel=document.getElementById('requestService');if(!sel)return;if(!catalogData.length){try{const rows=await fetchSheet('Catalog');catalogData=rows.map(r=>({pillar:(r.c[0]?.v||'').toString().trim(),service:(r.c[1]?.v||'').toString().trim(),desc:(r.c[2]?.v||'').toString(),active:(r.c[3]?.v||'Yes').toString().trim().toLowerCase(),order:parseFloat(r.c[4]?.v)||99})).filter(s=>s.pillar&&s.service&&s.pillar!=='Pillar'&&s.active!=='no').filter(s=>!/meeting/i.test(s.service));}catch(e){}}const keep=preselect||sel.value;const pillars=[...new Set(catalogData.map(s=>s.pillar))];sel.innerHTML='<option value="">Select a service...</option>'+pillars.map(p=>`<optgroup label="${p}">`+catalogData.filter(s=>s.pillar===p).sort((a,b)=>a.order-b.order).map(s=>`<option value="${s.service} (${s.pillar})">${s.service}</option>`).join('')+'</optgroup>').join('')+'<option value="Other">Other (describe below)</option>';if(keep)sel.value=keep;} function clientStatusLabel(s){return s==='New'?'Requested':s;} function clientRequestCard(r){const id=(r.c[0]?.v||'').toString();const st=(r.c[5]?.v||'New').toString();return renderRequestItem(r,false).replace(/<span class="task-status ([^"]*)">[^<]*<\/span>/,`<span class="task-status $1">${clientStatusLabel(st)}</span>`).replace(/<\/div>$/,clientWorkLine(id,st)+'</div>');} async function loadClientTotalHours(clientId){try{const res=await fetch(`${SCRIPT_URL}?action=getTimeLog&clientId=${encodeURIComponent(clientId)}&t=${Date.now()}`);const json=await res.json();const total=(json.data||[]).reduce((t,l)=>t+(parseFloat(l['Hours'])||0),0);const el=document.getElementById('sumTotalHours');if(el)el.textContent=decimalToHHMM(total);}catch(e){}} async function renderClientServicesBlock(clientId){const el=document.getElementById('servicesList');if(!el)return;try{const [rows]=await Promise.all([fetchSheet('Requests'),loadWorkSessions()]);const items=rows.filter(r=>r.c[1]?.v===clientId&&(r.c[0]?.v||'').toString().startsWith('R')&&(r.c[5]?.v||'')!=='Cancelled').slice().reverse().slice(0,5);const billed=el.innerHTML.includes('service-item')?`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;padding:0.9rem 1rem 0.2rem;">BILLED SERVICES</div>`+el.innerHTML:'';const reqHtml=items.length?items.map(clientRequestCard).join('')+`<div style="padding:0.4rem 1rem;"><button class="about-link-btn" onclick="showTab('requests',document.querySelector('#clientNav .nav-item-btn[onclick*=&quot;requests&quot;]'))">SEE ALL REQUESTS</button></div>`:'<div class="empty-state">No services requested yet.</div>';el.innerHTML=reqHtml+billed;}catch(e){}} async function loadClientPaymentsView(clientId){const el=document.getElementById('tabPayments');if(!el)return;el.innerHTML='<div class="section-title" style="border-top:none;padding-top:1rem;">PAYMENTS</div><div class="empty-state">Loading...</div>';await loadPayCache();const mine=payCache.filter(p=>p.clientId===clientId&&p.status!=='Rejected');const due=mine.filter(p=>p.status!=='Paid');const paid=mine.filter(p=>p.status==='Paid');const balance=due.reduce((t,p)=>t+(parseFloat(p.amount)||0),0);const esc=s=>(s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;');const card=p=>{const isLink=/^https?:/.test(p.response);let h=`<div style="background:#FFFFFF;border:1px solid #E3DED4;border-left:3px solid #D4A574;padding:1rem;margin:0 1rem 0.6rem;"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.5rem;"><div style="color:#1A1A1A;font-size:0.88rem;">${esc(p.desc)||'Payment'}</div><div style="color:#1A1A1A;font-size:1.1rem;white-space:nowrap;">$${esc(p.amount)}</div></div><div style="color:#8a6a3d;font-size:0.72rem;margin-top:0.25rem;letter-spacing:0.05em;">${(()=>{const dd=p.status!=='Paid'&&p.due?parseAUDate(String(p.due).slice(0,10)):null;const t=new Date();t.setHours(0,0,0,0);const n=dd&&dd<t?Math.floor((t-dd)/864e5):0;return n?'<span style="color:#c0392b;font-weight:600;">OVERDUE · '+n+' day'+(n===1?'':'s')+'</span> · ':'';})()}${p.due?'Due '+esc(p.due):'Due on receipt'}</div>`;if(isLink)h+=`<a href="${p.response}" target="_blank" rel="noopener" class="btn" style="display:block;text-align:center;text-decoration:none;margin-top:0.7rem;">PAY NOW</a>`;else if(p.response)h+=`<div style="color:#1A1A1A;font-size:0.8rem;white-space:pre-wrap;background:#FAF8F5;border:1px solid #E3DED4;padding:0.6rem;margin-top:0.6rem;">${esc(p.response)}</div>`;else h+=`<div style="color:#999;font-size:0.75rem;margin-top:0.5rem;font-style:italic;">Payment details will be shared here shortly.</div>`;return h+'</div>';};const paidRow=p=>`<div style="display:flex;justify-content:space-between;gap:0.5rem;padding:0.6rem 1rem;border-bottom:1px solid #EDE9E1;font-size:0.8rem;"><span style="color:#1A1A1A;">${esc(p.desc)||'Payment'}</span><span style="color:#2E7D32;white-space:nowrap;">&#10003; $${esc(p.amount)}</span></div>`;el.innerHTML=`<div class="section-title" style="border-top:none;padding-top:1rem;">BALANCE DUE</div><div class="card" style="margin:0 1rem 0.8rem;"><div class="card-value">$${balance.toFixed(2)}</div><div class="card-sub">${due.length?due.length+' payment'+(due.length===1?'':'s')+' pending':'all paid, thank you'}</div></div><div class="section-title">TO PAY</div>${due.length?due.map(card).join(''):'<div class="empty-state">Nothing to pay right now.</div>'}<div class="section-title">PAID</div>${paid.length?paid.slice().reverse().map(paidRow).join(''):'<div class="empty-state">No payments yet.</div>'}`;} function renderClientStrips(){const html=stripClients.map((c,i)=>{const n=c.unread+c.newReq;return `<button class="cs-item${c.id===currentDetailClientId?' active':''}" onclick="openClientFromStrip(${i})" title="${c.name}"><div class="cs-wrap"><div class="cs-avatar">${c.photo?`<img src="https://drive.google.com/thumbnail?id=${c.photo}&sz=w120" alt="" loading="lazy">`:`<span>${c.name.charAt(0).toUpperCase()}</span>`}</div>${n?`<span class="cs-badge">${n}</span>`:''}</div><div class="cs-name">${c.name.split(' ')[0]}</div></button>`;}).join('');['staffClientStrip','staffClientStrip2'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=stripClients.length?html:'';});} async function loadClientStrips(){ensureStripStyle();try{const [rows,msgs]=await Promise.all([fetchSheet('Clients'),fetchSheet('Messages')]);let list=rows.map(r=>({id:(r.c[0]?.v||'').toString().trim(),name:(r.c[1]?.v||'').toString().trim(),photo:(r.c[11]?.v||'').toString().trim()})).filter(c=>c.id&&c.id!=='ClientID'&&!STAFF_IDS.includes(c.id));if(STAFF_PERMS.allowedClients!=='ALL'){const a=STAFF_PERMS.allowedClients.split(',').map(s=>s.trim());list=list.filter(c=>a.includes(c.id));}const unread={};msgs.forEach(r=>{const cid=(r.c[0]?.v||'').toString().trim();const from=(r.c[1]?.v||'').toString().trim();if(cid&&from!=='PAL'&&from!=='Staff'&&from!=='From'&&!r.c[4]?.v)unread[cid]=(unread[cid]||0)+1;});const reqNew={};Object.values(typeof staffReqCache==='object'?staffReqCache:{}).forEach(j=>{if(reqStatusOf(j.id,j.status)==='New')reqNew[j.clientId]=(reqNew[j.clientId]||0)+1;});list.forEach(c=>{c.name=c.name||c.id;c.unread=unread[c.id]||0;c.newReq=reqNew[c.id]||0;});stripClients=list.sort((a,b)=>(b.unread+b.newReq)-(a.unread+a.newReq));renderClientStrips();}catch(e){}} function openClientFromStrip(i){const c=stripClients[i];if(!c)return;goToStaffTab('staffClients');showClientDetail(c.id,c.name,c.photo);c.unread=0;renderClientStrips();} function actSetClient(cid){const sel=document.getElementById('actClient');if(sel&&sel.value!==cid)sel.value=cid;const a=document.getElementById('calApptClient');if(a)a.value=cid;const allBox=document.getElementById('actNotifyAll');const t=document.getElementById('notifTarget');const s=document.getElementById('notifSpecificClient');if(t){t.value=(allBox&&allBox.checked)?'all':'specific';}if(s&&cid)s.value=cid;const d=document.getElementById('dashActivityClient');if(d&&d.value!==cid){d.value=cid;renderActivityFields();}actRenderPicker();} function openClientTasks(cid){goToStaffTab('staffClients');showClientDetail(cid,CLIENT_NAMES[cid]||cid,(clientPhotoMap[cid]||{}).photo||'');const tab=document.querySelector('.staff-sub-tab[onclick*="detailTasks"]');showSubTab('detailTasks',tab);} async function authRequest(body,fallbackError){const errorEl=document.getElementById('loginError');const loadEl=document.getElementById('loginLoading');errorEl.textContent='';loadEl.textContent=body.action==='googleLogin'?'Verifying with Google...':'Verifying...';try{const res=await postToScript(body);const json=await res.json();loadEl.textContent='';if(json.success&&json.token&&json.user)authStart(json.user,json.token);else errorEl.textContent=json.error||fallbackError;}catch(e){loadEl.textContent='';errorEl.textContent='Connection error. Please try again.';}} function fbClientBlock(job,status){if(!job)return '';const x=fbFor(job);if(x.review)return fbReviewHtml(x.review,x.replies);if(!['Done','Completed','Realizada'].includes(status))return '';const p=fbPicked[job]||0;return `<div style="margin-top:0.6rem;padding:0.7rem;border:1px solid #D4A574;background:#FFFFFF;"><div style="font-size:0.68rem;letter-spacing:0.15em;color:#1A1A1A;">HOW WAS THIS SERVICE?</div><div style="margin:0.3rem 0;">${[1,2,3,4,5].map(n=>`<button type="button" onclick="fbPick('${job}',${n})" style="background:none;border:none;font-size:1.5rem;cursor:pointer;padding:0 0.1rem;color:${n<=p?'#D4A574':'#DDD5C7'};">&#9733;</button>`).join('')}</div><textarea id="fbc_${job}" placeholder="Tell us more (optional)" style="width:100%;min-height:55px;background:#FAF8F5;border:1px solid #DDD5C7;padding:0.5rem;font-family:Georgia,serif;font-size:0.78rem;"></textarea><button class="btn btn-sm" style="margin-top:0.4rem;" onclick="fbSubmit('${job}')">SEND REVIEW</button><div class="error" id="fbe_${job}"></div></div>`;} function fbRerenderClient(){const cid=sessionStorage.getItem('clientId');if(document.getElementById('tabRequests')?.classList.contains('active'))loadRequestHistory(cid);if(document.getElementById('servicesList'))renderClientServicesBlock(cid);loadFeedbackHistory(cid);} async function stClientBox(){const dash=document.getElementById('tabDashboard');const cid=meId();if(!dash||!cid||cid.startsWith('STAFF'))return;await stLoad();const items=stItems(cid);let box=document.getElementById('stockClient');if(!items.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='stockClient';const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');dash.insertBefore(box,anchor||null);}const buy=stToBuy(cid);const rec=items.filter(x=>((stCur[cid+'|'+x.item]||{}).s)==='Restocked').map(x=>({x,t:sortKeyDate((stCur[cid+'|'+x.item]||{}).d)})).sort((a,b)=>b.t-a.t).slice(0,6);box.innerHTML='<div class="section-title">YOUR SUPPLIES</div><div style="margin:0 1rem 1rem;padding:0.8rem;background:#fff;border:1px solid #E3DED4;font-size:0.8rem;line-height:1.7;">'+(buy.length?`<div style="color:#8a6a3d;"><b>To buy (${buy.length}):</b> ${staffEsc(buy.map(x=>x.item).join(', '))}</div>`:'<div style="color:#2E7D32;">All supplies stocked.</div>')+(rec.length?`<div style="color:#6b6b6b;margin-top:0.3rem;"><b>Recently restocked:</b> ${rec.map(r=>staffEsc(r.x.item)+' ('+staffEsc(((stCur[cid+'|'+r.x.item]||{}).d||'').split(' ')[0])+')').join(', ')}</div>`:'')+'</div>';} function stClientBought(name){const cid=meId();const x=stItems(cid).find(i=>i.item===name);if(!x||!confirm('Mark "'+x.item+'" as bought?'))return;stSet(cid,x.cat,x.item,'Restocked','');stClientBox();} async function mtClientBox(){const dash=document.getElementById('tabDashboard');const cid=meId();if(!dash||!cid||cid.startsWith('STAFF'))return;await mtLoad();const items=mtItems(cid);let box=document.getElementById('maintClient');if(!items.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='maintClient';const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');dash.insertBefore(box,anchor||null);}const cur=x=>mtCur[cid+'|'+x.item]||{};const chip=s=>`<span style="background:${MT_ST[s][1]};color:#fff;font-size:0.6rem;letter-spacing:0.1em;padding:0.15rem 0.45rem;white-space:nowrap;">${MT_ST[s][0]}</span>`;const row=x=>{const c=cur(x);const extra=[c.note,c.d?c.d.split(' ')[0]:''].filter(Boolean).join(' · ');return `<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;padding:0.45rem 0;border-bottom:1px solid #EEE9E1;"><span style="font-size:0.82rem;color:#1A1A1A;">${staffEsc(x.item)} <span style="color:#999;font-size:0.68rem;">&middot; ${staffEsc(x.cat)}</span>${extra?`<br><span style="font-size:0.7rem;color:#8a8a8a;">${staffEsc(extra)}</span>`:''}</span>${c.s&&MT_ST[c.s]?chip(c.s):'<span style="font-size:0.68rem;color:#bbb;">not checked yet</span>'}</div>`;};const sub=t=>`<div style="color:#999;font-size:0.65rem;letter-spacing:0.2em;margin:0.6rem 0 0.2rem;">${t}</div>`;const todo=mtList(cid,'To Schedule'),bk=mtList(cid,'Booked');const done=mtList(cid,'Done').sort((a,b)=>sortKeyDate(cur(b).d)-sortKeyDate(cur(a).d)).slice(0,5);let h=(todo.length?sub('TO SCHEDULE ('+todo.length+')')+todo.map(row).join(''):'')+(bk.length?sub('BOOKED')+bk.map(row).join(''):'')+(done.length?sub('RECENTLY DONE')+done.map(row).join(''):'');if(!todo.length&&!bk.length)h='<div style="font-size:0.8rem;color:#2E7D32;padding:0.3rem 0;">Your property is up to date.</div>'+h;const cats=[...new Set(items.map(x=>x.cat))];h+=`<details style="margin-top:0.6rem;"><summary style="cursor:pointer;font-size:0.7rem;letter-spacing:0.15em;color:#8a6a3d;">SEE ALL MAINTENANCE</summary>${cats.map(c=>sub(staffEsc(c||'OTHER').toUpperCase())+items.filter(x=>x.cat===c).map(row).join('')).join('')}</details>`;box.innerHTML='<div class="section-title">PROPERTY CARE</div><div style="margin:0 1rem 1rem;padding:0.4rem 0.9rem 0.8rem;background:#fff;border:1px solid #E3DED4;">'+h+'</div>';} function clientJoinScreen(ref){const ls=document.getElementById('loginScreen');if(!ls||document.getElementById('clientJoinBox'))return;[...ls.children].forEach(c=>c.style.display='none');const f=document.createElement('div');f.id='clientJoinBox';f.className='login-box';f.style.maxWidth='420px';const fld=(id,label,type,ph)=>`<label style="display:block;font-size:0.65rem;letter-spacing:0.15em;color:#8a8a8a;margin:0.6rem 0 0.25rem;text-align:left;">${label}</label><input id="${id}" type="${type}" placeholder="${ph}" style="margin-bottom:0;">`;f.innerHTML=`<h2>CREATE YOUR ACCOUNT</h2><div style="font-size:0.78rem;color:#6b6b6b;margin-bottom:0.6rem;line-height:1.6;">${ref?'You were invited by a PAL client. Your 15% welcome discount will be applied to your first service. ':''}Fill in your details and PAL will confirm your account by email.</div>${fld('cjName','FULL NAME *','text','Your full name')}${fld('cjEmail','EMAIL *','email','you@email.com')}${fld('cjPhone','PHONE *','tel','04xx xxx xxx')}${fld('cjAddr','SUBURB OR ADDRESS','text','e.g. Pyrmont NSW')}${fld('cjPass','CREATE A PASSWORD * (8+ characters)','password','')}${fld('cjPass2','CONFIRM PASSWORD *','password','')}<button class="btn" style="margin-top:1rem;" onclick="clientJoinSubmit('${ref}')">CREATE MY ACCOUNT</button><div class="error" id="cjError"></div><div style="margin-top:0.8rem;font-size:0.72rem;"><a href="${location.pathname}" style="color:#8a8a8a;">Already have an account? Log in</a></div>`;ls.appendChild(f);ls.style.display='flex';} async function clientJoinSubmit(ref){const v=id=>(document.getElementById(id)?.value||'').trim();const err=document.getElementById('cjError');if(!v('cjName')||!v('cjEmail')||!v('cjPhone')){err.textContent='Please fill in your name, email and phone.';return;}if(v('cjPass').length<8){err.textContent='Your password must have at least 8 characters.';return;}if(v('cjPass')!==v('cjPass2')){err.textContent='The passwords do not match.';return;}err.textContent='Sending...';try{const j=await (await postToScript({action:'refSignup',ref,name:v('cjName'),email:v('cjEmail').toLowerCase(),phone:v('cjPhone'),address:v('cjAddr'),password:v('cjPass')})).json();if(!j.success){err.textContent=j.error||'Could not send. Please try again.';return;}history.replaceState(null,'',location.pathname);document.getElementById('clientJoinBox').innerHTML='<h2>THANK YOU!</h2><div style="font-size:0.85rem;color:#6b6b6b;line-height:1.7;">We received your details. PAL will review them and email you as soon as your account is ready.</div>';}catch(e){err.textContent='Connection error. Please try again.';}} async function refClientCard(cid){try{if(!cid||String(cid).indexOf('STAFF')===0)return;const tab=document.getElementById('tabDashboard');if(!tab)return;let box=document.getElementById('refCard');if(!box){box=document.createElement('div');box.id='refCard';tab.appendChild(box);}const j=await xeroCall('refInfo');if(!j||!j.success){box.innerHTML='';return;}const vs=(j.vouchers||[]).filter(v=>v.status!=='Used');box.innerHTML=`<div class="section-title">INVITE A FRIEND</div><div style="margin:0 1rem 1rem;padding:1rem;background:#fff;border:1px solid #E3DED4;border-left:3px solid #D4A574;font-size:0.82rem;line-height:1.6;">Share PAL with a friend. They get <b>${j.percent}% off</b> their first service, and you get <b>${j.percent}% off</b> your next one after their first service.<div style="margin:0.7rem 0;padding:0.5rem;background:#FAF8F5;border:1px solid #E3DED4;font-size:0.75rem;word-break:break-all;">${staffEsc(j.link)}</div><button class="btn btn-sm" style="width:auto;" onclick="refShare('${staffEsc(j.link)}')">SHARE MY LINK</button><span id="refMsg" style="margin-left:0.6rem;color:#2E7D32;font-size:0.75rem;"></span>${vs.length?'<div style="margin-top:0.8rem;">'+vs.map(v=>`<div style="color:${v.status==='Available'?'#2E7D32':'#8a6a3d'};">${v.status==='Available'?'&#10003;':'&#9679;'} ${v.percent}% off: ${staffEsc(v.reason)}${v.status==='Pending'?' (unlocks after their first service)':''}</div>`).join('')+'</div>':''}</div>`;}catch(e){}} function dayClientOpts(){const n=(typeof CLIENT_NAMES==='object'&&CLIENT_NAMES)||{};return '<option value="">Choose a client</option><option value="">No client (errand)</option>'+Object.keys(n).filter(k=>/^C[0-9]+$/.test(k)).map(k=>`<option value="${k}">${staffEsc(n[k])}</option>`).join('');} async function spClientBox(cid){const dash=document.getElementById('tabDashboard');if(!dash||!cid||String(cid).startsWith('STAFF'))return;let b=document.getElementById('spClient');if(!b){b=document.createElement('div');b.id='spClient';const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');dash.insertBefore(b,anchor||null);}await spLoad();spPanel(b,false,cid);} async function invClientBox(cid){const dash=document.getElementById('tabDashboard');if(!dash||!cid||String(cid).startsWith('STAFF'))return;await invLoad();const items=invItems(cid);let box=document.getElementById('invClient');if(!items.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='invClient';const sp=document.getElementById('spClient');const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');if(sp)sp.before(box);else dash.insertBefore(box,anchor||null);}const lo=invLow(cid);box.innerHTML=`<div class="section-title">YOUR INVENTORY</div><div style="margin:0 1rem 1rem;padding:0.8rem;background:#fff;border:1px solid #E3DED4;font-size:0.8rem;line-height:1.7;">${lo.length?`<div style="color:#8a6a3d;"><b>Running low (${lo.length}):</b> ${lo.map(x=>staffEsc(x.item)+' ('+((invQ(cid,x.item)||{}).q||0)+' '+staffEsc(x.unit)+')').join(', ')}</div>`:'<div style="color:#2E7D32;">Everything is above the minimum.</div>'}<details style="margin-top:0.4rem;"><summary style="cursor:pointer;color:#8a6a3d;">See full inventory</summary>${items.map(x=>{const cu=invQ(cid,x.item);return `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #F0ECE4;padding:0.25rem 0;"><span>${staffEsc(x.item)}</span><span>${cu?cu.q+' '+staffEsc(x.unit):'-'} ${invChip(invSt(cid,x))}</span></div>`;}).join('')}</details></div>`;} async function linClientBox(cid){const dash=document.getElementById('tabDashboard');if(!dash||!cid||String(cid).startsWith('STAFF'))return;await linLoad();const it=linItems(cid);let box=document.getElementById('linClient');if(!it.length){if(box)box.innerHTML='';return;}if(!box){box=document.createElement('div');box.id='linClient';const a=document.getElementById('spClient');const anchor=[...dash.querySelectorAll('.section-title')].find(x=>x.textContent.trim()==='PAYMENT HISTORY');if(a)a.before(box);else dash.insertBefore(box,anchor||null);}box.innerHTML=`<div class="section-title">LINEN &amp; TOWELS</div><div style="margin:0 1rem 1rem;padding:0.8rem;background:#fff;border:1px solid #E3DED4;font-size:0.8rem;line-height:1.6;">${linSumHtml(cid)}<details style="margin-top:0.4rem;"><summary style="cursor:pointer;color:#8a6a3d;">See all items</summary>${it.map(x=>{const s=linGet(cid,x);return `<div style="border-bottom:1px solid #F0ECE4;padding:0.25rem 0;">${staffEsc(x.item)} <span style="color:#8a8a8a;font-size:0.72rem;">&middot; ${s.clean} clean &middot; ${s.use} in use &middot; ${s.laundry} laundry${s.damaged?' &middot; <span style="color:#c0392b;">'+s.damaged+' damaged</span>':''}</span></div>`;}).join('')}</details></div>`;} async function tmProfileBox(){const tab=document.getElementById('tabStaffProfile');if(!tab||!meId().startsWith('STAFF'))return;let b=document.getElementById('tmProfBox');if(!b){b=document.createElement('div');b.id='tmProfBox';tab.appendChild(b);}b.innerHTML='<div class="section-title">PAYMENT DETAILS</div><div class="empty-state">Loading...</div>';let j=null;try{j=await xeroCall('supplyAct',{act:'maintScan',team:'me'});}catch(e){}if(!j||!j.success){b.innerHTML='<div class="section-title">PAYMENT DETAILS</div><div class="empty-state">Could not load your details.</div>';return;}b.innerHTML=`<div class="section-title">PAYMENT DETAILS</div><div style="margin:0 1rem 1rem;padding:0.9rem;background:#fff;border:1px solid #E3DED4;"><div style="font-size:0.75rem;color:#8a8a8a;margin-bottom:0.7rem;line-height:1.5;">These details go on your invoices to PAL. They are kept private and only the PAL admin can see them.${j.complete?'':' <b style="color:#c0392b;">Please complete them before your first invoice.</b>'}</div>${tmProfForm(j.profile,'')}</div>`;} function mgClientPlan(){try{const me=(typeof meId==='function'&&meId())||'';if(!me||me.indexOf('STAFF')===0)return;const w=document.getElementById('svcC');if(!w)return;const id='svcC_plan';let b=document.getElementById(id);const p=mgPlans?mgPlanOf(me):null;if(!p){if(b)b.style.display='none';return;}if(!b){b=document.createElement('div');b.className='svcBlk'+(svcOpen['B|'+id]===true?'':' svcClosed');b.id=id;b.innerHTML='<div class="svcHead" onclick="svcTog(&#39;'+id+'&#39;)"><span>MY HOURS PACKAGE</span><span class="svcChev">&#9662;</span></div><div class="svcBody"><div id="mgCliPlan" style="margin:0.6rem 1rem 1rem;padding:0.9rem;background:#fff;border:1px solid #E3DED4;"></div></div>';w.prepend(b);}b.style.display='';const m=mgMonth(0);const u=mgUsed(me,m);const h='<div style="font-size:0.92rem;">'+staffEsc(p.name)+'</div><div style="font-size:0.8rem;margin-top:0.3rem;">'+mgH(u)+' used of '+mgH(p.hours)+' this month</div>'+mgBar(u,p.hours)+'<div style="font-size:0.76rem;color:'+(u>p.hours?'#c0392b':'#2E7D32')+';">'+(u>p.hours?mgH(u-p.hours)+' over your package':mgH(p.hours-u)+' left this month')+'</div>';const el=document.getElementById('mgCliPlan');if(el&&el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h;}}catch(e){}} async function idClientPaint(){try{const me=sessionStorage.getItem('clientId')||'';if(!me||me.indexOf('STAFF')===0)return;const ab=document.getElementById('askBox');if(!ab)return;await idLoad();let qts=[];try{await qtLoad();qts=qtRecs(me);}catch(e){}const mine=(idList||[]).filter(x=>x.cid===me).slice(0,5);let el=document.getElementById('askList');if(!mine.length){if(el)el.remove();return;}if(!el){el=document.createElement('div');el.id='askList';el.style.cssText='margin-top:0.9rem;border-top:1px solid #EEE9E1;padding-top:0.6rem;';ab.appendChild(el);}const h='<div style="font-size:0.62rem;letter-spacing:0.15em;color:#8a6a3d;margin-bottom:0.3rem;">YOUR IDEAS</div>'+mine.map(x=>{const q=qts.some(r=>(r.created||0)>=x.t);const st=q?'Quote ready in Quotes and Approvals':(x.replied?'Pamela replied, see Messages':'Received, Pamela will contact you soon');const col=q?'#8a6a3d':(x.replied?'#2196F3':'#2E7D32');return '<div style="padding:0.35rem 0;border-bottom:1px solid #F3EFE8;font-size:0.8rem;"><div>&ldquo;'+staffEsc(x.text)+'&rdquo;</div><div style="font-size:0.7rem;color:'+col+';">'+st+'</div></div>';}).join('');if(el.dataset.h!==h){el.dataset.h=h;el.innerHTML=h;}}catch(e){}}
async function sboClientPaint(){const nm=document.getElementById('clientViewStaffName');if(!nm||!sboCid)return;const card=nm.parentElement;if(!card)return;sboCss();let box=document.getElementById('sboClient');if(!box){box=document.createElement('div');box.id='sboClient';card.appendChild(box);}const o=await sboGet(sboCid);if(!o||(!o.bio&&!o.langs)){box.innerHTML='';return;}box.innerHTML=sboView(sboCid,o,false);} function openClientMessages(cid){goToStaffTab('staffClients');showClientDetail(cid,CLIENT_NAMES[cid]||cid,'');} function requestCatalogService(idx){const s=catalogData[idx];if(!s)return;const btn=document.querySelector(`#clientNav .nav-item-btn[onclick*="'requests'"]`);showTab('requests',btn);const t=document.getElementById('requestText');t.value=`Service: ${s.service} (${s.pillar})

`;t.focus();document.getElementById('contentArea').scrollTop=0;} async function updateRequestStatus(id,status){try{await fetch(SCRIPT_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'updateRow',sheet:'Requests',idField:'RequestID',id,updates:{Status:status}})});setTimeout(loadStaffRequests,900);}catch(e){alert('Error updating request.');}}
/* ===== v190 Login: clear "please wait" screen with steps, no double attempts ===== */

function lgStep(i,state){const el=document.getElementById('lgS'+i);if(!el)return;const ic=el.querySelector('.ic');if(state==='done'){ic.innerHTML='&#10003;';ic.style.color='#2E7D32';el.style.color='#1A1A1A';}else if(state==='now'){ic.innerHTML='&#9679;';ic.style.color='#D4A574';el.style.color='#1A1A1A';}else{ic.innerHTML='&#9675;';ic.style.color='#bbb';el.style.color='#9a9a9a';}}
function lgShow(google){let o=document.getElementById('lgOv');if(!o){o=document.createElement('div');o.id='lgOv';o.style.cssText='position:fixed;inset:0;z-index:2000;background:#F7F4EE;display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;padding:1.5rem;box-sizing:border-box;';document.body.appendChild(o);if(!document.getElementById('lgCss')){const s=document.createElement('style');s.id='lgCss';s.textContent='@keyframes lgMove{0%{left:-40%}100%{left:100%}}';document.head.appendChild(s);}}
 const st=(i,t)=>'<div id="lgS'+i+'" style="display:flex;gap:0.6rem;align-items:center;font-size:0.85rem;margin:0.35rem 0;"><span class="ic" style="width:1rem;text-align:center;"></span><span>'+t+'</span></div>';
 o.innerHTML='<div style="width:100%;max-width:340px;text-align:center;"><img src="pal-logo-black.jpeg" alt="PAL" style="width:96px;height:96px;object-fit:cover;border-radius:8px;"><div style="font-size:0.78rem;letter-spacing:0.25em;margin:1.2rem 0 0.8rem;color:#1A1A1A;">SIGNING YOU IN</div><div style="position:relative;height:3px;background:#E3DED4;overflow:hidden;border-radius:3px;"><div id="lgBar" style="position:absolute;top:0;width:40%;height:100%;background:#D4A574;animation:lgMove 1.2s linear infinite;"></div></div><div id="lgMsg" style="font-size:0.8rem;color:#6b6b6b;margin:0.9rem 0 1rem;line-height:1.5;">Please wait, this can take up to 15 seconds.<br>Do not close the app.</div><div style="text-align:left;display:inline-block;">'+st(1,google?'Google account confirmed':'Details sent')+st(2,'Checking your PAL account...')+st(3,'Opening your portal')+'</div><div id="lgAct" style="margin-top:1rem;"></div></div>';
 o.style.display='flex';lgStep(1,'done');lgStep(2,'now');lgStep(3,'');}
function lgMsg(h){const m=document.getElementById('lgMsg');if(m)m.innerHTML=h;}
function lgHide(){lgT.forEach(clearTimeout);lgT=[];const o=document.getElementById('lgOv');if(o)o.style.display='none';lgBusy=false;}
function lgFail(text){lgT.forEach(clearTimeout);lgT=[];const b=document.getElementById('lgBar');if(b){b.style.animation='none';b.style.width='100%';b.style.left='0';b.style.background='#c0392b';}lgStep(2,'');lgMsg('<span style="color:#c0392b;">'+staffEsc(text||'Could not sign you in.')+'</span>');const a=document.getElementById('lgAct');if(a)a.innerHTML='<button type="button" class="btn" style="width:auto;padding:0.6rem 1.6rem;margin:0;" onclick="lgHide()">TRY AGAIN</button>';lgBusy=false;}
/* ===== v197 Session: answers to an old login never log out the new one; RELOAD works; no banner on the login screen ===== */

function palReload(){try{palBanner(false);}catch(e){}try{const u=location.pathname+'?r='+Date.now()+(location.hash||'');location.replace(u);}catch(e){location.reload();}}
/* ===== v221 Client security: own password (required when PAL created it), forgot password, optional 2-step verification (email code or authenticator app), trusted device 30 days ===== */

function secDev(){let d='';try{d=localStorage.getItem('palDev')||'';if(!d){d=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');localStorage.setItem('palDev',d);}}catch(e){}return d;}
function secIsClient(){return /^C\d+$/.test(sessionStorage.getItem('clientId')||'');}
function secBox(id,z,html){let o=document.getElementById(id);if(!o){o=document.createElement('div');o.id=id;document.body.appendChild(o);}o.style.cssText='position:fixed;inset:0;z-index:'+z+';background:rgba(247,244,238,0.98);overflow-y:auto;font-family:Georgia,serif;color:#1A1A1A;display:block;';o.innerHTML='<div style="max-width:420px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 2.2rem) 1.2rem 2rem;">'+html+'</div>';return o;}
function secHide(id){const o=document.getElementById(id);if(o)o.style.display='none';}
function secMsg(id,t,ok){const m=document.getElementById(id);if(m){m.style.color=ok?'#2E7D32':'#c0392b';m.textContent=t||'';}}
function secHead(t,sub){return '<div style="text-align:center;"><div style="font-size:1.6rem;">&#128274;</div><div style="font-size:0.7rem;letter-spacing:0.24em;color:#8a6a3d;margin-top:0.5rem;">'+t+'</div>'+(sub?'<div style="font-size:0.85rem;color:#4a4a4a;margin-top:0.5rem;line-height:1.5;">'+sub+'</div>':'')+'</div>';}
function secBtn(t,fn,ghost){return '<button type="button" class="btn" style="width:100%;margin:0.8rem 0 0;'+(ghost?'background:#fff;color:#1A1A1A;border:1px solid #D9D3C7;':'')+'" onclick="'+fn+'">'+t+'</button>';}
async function secPost(b){try{const r=await postToScript(b);return await r.json();}catch(e){return {success:false,error:'Connection error. Please try again.'};}}
function sec2fa(j){secPend=j;const em=j.method==='email';secBox('sec2fa',2900,secHead('VERIFY IT IS YOU',em?'We sent a 6 digit code to <b>'+psEsc(j.to||'your email')+'</b>.':'Open your authenticator app and type the 6 digit code for PAL.')+'<input id="sec2fCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" style="'+SEC_INP+'margin-top:1.2rem;text-align:center;font-size:1.5rem;letter-spacing:0.4em;" onkeydown="if(event.key===&#39;Enter&#39;)sec2faGo()"><label style="display:flex;gap:0.5rem;align-items:center;font-size:0.8rem;margin-top:0.8rem;"><input type="checkbox" id="sec2fTrust" checked style="width:18px;height:18px;accent-color:#8a6a3d;"> Trust this device for 30 days</label><div id="sec2fMsg" style="font-size:0.8rem;margin-top:0.6rem;text-align:center;"></div>'+secBtn('VERIFY','sec2faGo()')+(em?'<div style="text-align:center;margin-top:0.9rem;font-size:0.78rem;"><a href="#" style="color:#8a6a3d;" onclick="sec2faResend();return false;">Send a new code</a></div>':'')+'<div style="text-align:center;margin-top:0.7rem;font-size:0.78rem;"><a href="#" style="color:#8a8a8a;" onclick="secHide(&#39;sec2fa&#39;);return false;">Cancel</a></div>');setTimeout(()=>{const i=document.getElementById('sec2fCode');if(i)i.focus();},100);}
async function sec2faGo(){const code=((document.getElementById('sec2fCode')||{}).value||'').replace(/\D/g,'');if(code.length!==6){secMsg('sec2fMsg','Please type the 6 digit code.');return;}secMsg('sec2fMsg','Checking...',true);
 const j=await secPost({action:'secVerify',pending:secPend&&secPend.pending,code,trust:!!(document.getElementById('sec2fTrust')||{}).checked,device:secDev()});
 if(j&&j.success&&j.token&&j.user){secHide('sec2fa');authStart(j.user,j.token);if(j.mustChange)setTimeout(secForce,300);return;}secMsg('sec2fMsg',(j&&j.error)||'Could not check the code.');if(j&&/log in again/i.test(j.error||''))setTimeout(()=>secHide('sec2fa'),2500);}
async function sec2faResend(){const j=await secPost({action:'secResend',pending:secPend&&secPend.pending});secMsg('sec2fMsg',j&&j.success?'A new code is on its way.':(j&&j.error)||'Could not send.',!!(j&&j.success));}
function secForce(){if(!secIsClient())return;secBox('secForce',2950,secHead('CREATE YOUR OWN PASSWORD','For your security, please replace the password PAL gave you with one only you know.')+'<div style="'+SEC_LAB+'margin-top:1.3rem;">NEW PASSWORD</div><input id="secFP1" type="password" autocomplete="new-password" style="'+SEC_INP+'"><div style="'+SEC_LAB+'">TYPE IT AGAIN</div><input id="secFP2" type="password" autocomplete="new-password" style="'+SEC_INP+'" onkeydown="if(event.key===&#39;Enter&#39;)secForceGo()"><div style="font-size:0.72rem;color:#8a8a8a;margin-top:0.4rem;">At least 8 characters.</div><div id="secFMsg" style="font-size:0.8rem;margin-top:0.6rem;text-align:center;"></div>'+secBtn('SAVE MY PASSWORD','secForceGo()')+'<div style="text-align:center;margin-top:0.9rem;font-size:0.78rem;"><a href="#" style="color:#8a8a8a;" onclick="secHide(&#39;secForce&#39;);logout();return false;">Log out</a></div>');}
async function secForceGo(){const a=(document.getElementById('secFP1')||{}).value||'',b=(document.getElementById('secFP2')||{}).value||'';if(a.length<8){secMsg('secFMsg','Your password must have at least 8 characters.');return;}if(a!==b){secMsg('secFMsg','The two passwords are not the same.');return;}secMsg('secFMsg','Saving...',true);
 const j=await psCall({action:'secChangePw',password:a});if(j&&j.success){secBox('secForce',2950,secHead('ALL SET','Your new password is saved. Use it next time you log in.')+'<div style="background:#fff;border-radius:16px;box-shadow:0 6px 22px rgba(26,26,26,0.05);padding:0.9rem 1rem;margin-top:1.3rem;font-size:0.84rem;"><div style="'+SEC_LAB+'margin-top:0;">2-STEP VERIFICATION · OPTIONAL</div><div style="margin-top:0.35rem;color:#4a4a4a;line-height:1.5;">For extra safety, after your password the app can also ask for a 6 digit code. This device can be trusted for 30 days, so you are not asked every time.</div>'+secBtn('CODE BY EMAIL','secHide(&#39;secForce&#39;);secOpenSetup(&#39;email&#39;)',1)+secBtn('AUTHENTICATOR APP','secHide(&#39;secForce&#39;);secOpenSetup(&#39;totp&#39;)',1)+'</div>'+secBtn('NOT NOW','secHide(&#39;secForce&#39;)')+'<div style="text-align:center;font-size:0.72rem;color:#8a8a8a;margin-top:0.7rem;">You can turn it on any time in the menu, SECURITY.</div>');return;}secMsg('secFMsg',(j&&j.error)||'Could not save. Please try again.');}
/* forgot password */
function secForgot(){const e=((document.getElementById('loginEmail')||{}).value||'').trim();secBox('secFg',2900,secHead('RESET YOUR PASSWORD','Type the email you use with PAL. We will send you a 6 digit code.')+'<div style="'+SEC_LAB+'margin-top:1.3rem;">EMAIL</div><input id="secFgE" type="email" value="'+psEsc(e)+'" style="'+SEC_INP+'"><div id="secFgStep2" style="display:none;"><div style="'+SEC_LAB+'">CODE FROM THE EMAIL</div><input id="secFgC" inputmode="numeric" maxlength="6" style="'+SEC_INP+'letter-spacing:0.3em;"><div style="'+SEC_LAB+'">NEW PASSWORD</div><input id="secFgP1" type="password" autocomplete="new-password" style="'+SEC_INP+'"><div style="'+SEC_LAB+'">TYPE IT AGAIN</div><input id="secFgP2" type="password" autocomplete="new-password" style="'+SEC_INP+'"><div style="font-size:0.72rem;color:#8a8a8a;margin-top:0.4rem;">At least 8 characters.</div></div><div id="secFgMsg" style="font-size:0.8rem;margin-top:0.6rem;text-align:center;"></div><div id="secFgBtn">'+secBtn('SEND ME A CODE','secForgotSend()')+'</div><div style="text-align:center;margin-top:0.9rem;font-size:0.78rem;"><a href="#" style="color:#8a8a8a;" onclick="secHide(&#39;secFg&#39;);return false;">Back to login</a></div>');}
async function secForgotSend(){const e=((document.getElementById('secFgE')||{}).value||'').trim().toLowerCase();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){secMsg('secFgMsg','Please type a valid email.');return;}secMsg('secFgMsg','Sending...',true);const j=await secPost({action:'secForgot',email:e});
 if(j&&j.success){secMsg('secFgMsg','If this email is registered with PAL, a code is on its way. Check your inbox and spam.',true);document.getElementById('secFgStep2').style.display='block';document.getElementById('secFgBtn').innerHTML=secBtn('SAVE NEW PASSWORD','secForgotSave()')+'<div style="text-align:center;margin-top:0.6rem;font-size:0.76rem;"><a href="#" style="color:#8a6a3d;" onclick="secForgotSend();return false;">Send a new code</a></div>';}else secMsg('secFgMsg',(j&&j.error)||'Could not send.');}
async function secForgotSave(){const e=((document.getElementById('secFgE')||{}).value||'').trim().toLowerCase();const c=((document.getElementById('secFgC')||{}).value||'').replace(/\D/g,'');const a=(document.getElementById('secFgP1')||{}).value||'',b=(document.getElementById('secFgP2')||{}).value||'';
 if(c.length!==6){secMsg('secFgMsg','Please type the 6 digit code.');return;}if(a.length<8){secMsg('secFgMsg','Your password must have at least 8 characters.');return;}if(a!==b){secMsg('secFgMsg','The two passwords are not the same.');return;}secMsg('secFgMsg','Saving...',true);
 const j=await secPost({action:'secReset',email:e,code:c,password:a});if(j&&j.success){secBox('secFg',2900,secHead('PASSWORD CHANGED','You can now log in with your new password.')+secBtn('LOG IN','secHide(&#39;secFg&#39;)'));const p=document.getElementById('loginPassword');if(p)p.value='';const le=document.getElementById('loginEmail');if(le)le.value=e;return;}secMsg('secFgMsg',(j&&j.error)||'Could not save.');}
/* SECURITY panel */
async function secOpen(){secSetup=null;secBox('secPanel',2600,secHead('SECURITY')+'<div class="empty-state" style="margin-top:1rem;">Loading...</div>');const j=await psCall({action:'secStatus'});secPaint(j&&j.success?j:{method:'',trustedDevices:0,err:(j&&j.error)||'Could not load.'});}
function secPaint(st){const card=h=>'<div style="background:#fff;border-radius:16px;box-shadow:0 6px 22px rgba(26,26,26,0.05);padding:0.9rem 1rem;margin-top:1rem;font-size:0.84rem;">'+h+'</div>';const m=st.method;secPaint.st=st;
 let h=secHead('SECURITY','Your password and how you confirm it is you.')+(st.err?'<div style="color:#c0392b;text-align:center;margin-top:0.8rem;font-size:0.8rem;">'+psEsc(st.err)+'</div>':'');
 h+=card('<div style="'+SEC_LAB+'margin-top:0;">CHANGE MY PASSWORD</div><div style="'+SEC_LAB+'">CURRENT PASSWORD</div><input id="secCP0" type="password" autocomplete="current-password" style="'+SEC_INP+'"><div style="'+SEC_LAB+'">NEW PASSWORD</div><input id="secCP1" type="password" autocomplete="new-password" style="'+SEC_INP+'"><div style="'+SEC_LAB+'">TYPE IT AGAIN</div><input id="secCP2" type="password" autocomplete="new-password" style="'+SEC_INP+'"><div id="secCPMsg" style="font-size:0.8rem;margin-top:0.5rem;"></div>'+secBtn('SAVE NEW PASSWORD','secChange()'));
 let t='<div style="'+SEC_LAB+'margin-top:0;">2-STEP VERIFICATION</div><div style="margin-top:0.35rem;">'+(m?'<b style="color:#2E7D32;">&#10003; On</b> · '+(m==='totp'?'code from an authenticator app':'code by email')+'<div style="font-size:0.74rem;color:#8a8a8a;margin-top:0.25rem;">Asked when you log in with your password on a new device. Trusted devices: '+(st.trustedDevices||0)+' (30 days).</div>':'<b style="color:#8a8a8a;">Off</b><div style="font-size:0.74rem;color:#8a8a8a;margin-top:0.25rem;">Optional. After your password, the app also asks for a 6 digit code. Your device can be trusted for 30 days, so you are not asked every time.</div>')+'</div>';
 if(secSetup){const sx=secSetup;t+='<div style="margin-top:0.8rem;padding-top:0.7rem;border-top:1px solid #F1ECE3;">'+(sx.m==='totp'?'<div>1. Open Google Authenticator or Microsoft Authenticator and scan this code:</div><div id="secQr" style="display:flex;justify-content:center;margin:0.7rem 0;"></div><div style="font-size:0.72rem;color:#8a8a8a;word-break:break-all;">Or type this key in the app: <b>'+psEsc(sx.secret)+'</b></div><div style="margin-top:0.6rem;">2. Type the 6 digit code the app shows:</div>':'<div>We sent a 6 digit code to <b>'+psEsc(sx.to||'your email')+'</b>. Type it here:</div>')+'<input id="secSuC" inputmode="numeric" maxlength="6" style="'+SEC_INP+'letter-spacing:0.3em;text-align:center;"><div id="secSuMsg" style="font-size:0.8rem;margin-top:0.5rem;"></div>'+secBtn('TURN ON','secSetupOk()')+secBtn('CANCEL','secSetup=null;secPaint(secPaint.st)',1)+'</div>';}
 else if(!m)t+='<div style="margin-top:0.6rem;">Choose how to get your code:</div>'+secBtn('CODE BY EMAIL','secSetupGo(&#39;email&#39;)',1)+secBtn('AUTHENTICATOR APP','secSetupGo(&#39;totp&#39;)',1)+'<div id="secSuMsg" style="font-size:0.8rem;margin-top:0.5rem;"></div>';
 else t+='<div style="margin-top:0.8rem;padding-top:0.7rem;border-top:1px solid #F1ECE3;"><div style="'+SEC_LAB+'margin-top:0;">TO TURN IT OFF, TYPE YOUR PASSWORD</div><input id="secOffP" type="password" autocomplete="current-password" style="'+SEC_INP+'"><div id="secOffMsg" style="font-size:0.8rem;margin-top:0.5rem;"></div>'+secBtn('TURN OFF','secOffGo()',1)+(st.trustedDevices?'<div style="text-align:center;margin-top:0.7rem;font-size:0.76rem;"><a href="#" style="color:#8a6a3d;" onclick="secForgetDev();return false;">Stop trusting all my devices</a></div>':'')+'</div>';
 h+=card(t)+secBtn('CLOSE','secHide(&#39;secPanel&#39;)',1);const o=secBox('secPanel',2600,h);
 if(secSetup&&secSetup.m==='totp')secQr(secSetup.uri);}
function secQr(uri){const go=()=>{const el=document.getElementById('secQr');if(!el||!window.QRCode)return;el.innerHTML='';new QRCode(el,{text:uri,width:180,height:180,colorDark:'#1A1A1A',colorLight:'#ffffff'});};if(window.QRCode){go();return;}const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';s.onload=go;document.head.appendChild(s);}
async function secChange(){const c=(document.getElementById('secCP0')||{}).value||'',a=(document.getElementById('secCP1')||{}).value||'',b=(document.getElementById('secCP2')||{}).value||'';if(!c){secMsg('secCPMsg','Please type your current password.');return;}if(a.length<8){secMsg('secCPMsg','Your new password must have at least 8 characters.');return;}if(a!==b){secMsg('secCPMsg','The two new passwords are not the same.');return;}secMsg('secCPMsg','Saving...',true);
 const j=await psCall({action:'secChangePw',current:c,password:a});if(j&&j.success){['secCP0','secCP1','secCP2'].forEach(i=>{const e=document.getElementById(i);if(e)e.value='';});secMsg('secCPMsg','✓ Password changed.',true);}else secMsg('secCPMsg',(j&&j.error)||'Could not save.');}
async function secSetupGo(m){secMsg('secSuMsg',m==='email'?'Sending the code...':'Preparing...',true);const j=await psCall({action:'secSetupStart',method:m});if(j&&j.success){secSetup={m,to:j.to,secret:j.secret,uri:j.uri};secPaint(secPaint.st);}else secMsg('secSuMsg',(j&&j.error)||'Could not start.');}
async function secSetupOk(){const c=((document.getElementById('secSuC')||{}).value||'').replace(/\D/g,'');if(c.length!==6){secMsg('secSuMsg','Please type the 6 digit code.');return;}secMsg('secSuMsg','Checking...',true);const j=await psCall({action:'secSetupConfirm',code:c,device:secDev()});if(j&&j.success){secSetup=null;const st=Object.assign({},secPaint.st,{method:j.method,trustedDevices:1});secPaint(st);}else secMsg('secSuMsg',(j&&j.error)||'Could not turn it on.');}
async function secOffGo(){const p=(document.getElementById('secOffP')||{}).value||'';if(!p){secMsg('secOffMsg','Please type your password.');return;}const j=await psCall({action:'secOff',current:p});if(j&&j.success)secPaint(Object.assign({},secPaint.st,{method:'',trustedDevices:0}));else secMsg('secOffMsg',(j&&j.error)||'Could not turn it off.');}
async function secForgetDev(){if(!confirm('Stop trusting all your devices? You will be asked for a code next time you log in.'))return;const j=await psCall({action:'secForgetDevices'});if(j&&j.success)secPaint(Object.assign({},secPaint.st,{trustedDevices:0}));}
async function secOpenSetup(m){await secOpen();await secSetupGo(m);setTimeout(()=>{const e=document.getElementById('secSuC');if(e)e.scrollIntoView({block:'center'});},400);}
/* ===== v297 Monthly plans: Essential 12h $800, Premium 24h $1,500, Signature 33h $2,000; one bank of hours for every service; each on-site visit counts at least 1 hour; hours reset every month; clients still without a plan listed (trial) ===== */

function plCat(name){return PAL_PLANS.find(x=>String(name||'').toLowerCase().indexOf(x.n.toLowerCase())===0)||null;}
function plVisitH(x){const h=x.hours||0;if(h<0.05)return 0;const onsite=/on-site|home visit|staff visit|in-person/i.test(x.type||'');return onsite?Math.max(1,h):h;}
function plRate(p){const c=plCat(p.name);return c?c.p/c.h:0;}
/* ===== v299 Plan usage table: every visit of the month (date, service, real hours, hours counted) for the client and in Monthly Plans ===== */



function plVisits(cid,m){return (mgTl||[]).filter(x=>x.clientId===cid&&mgIn(x.d,m)&&!/airbnb/i.test(x.svc||'')&&x.hours>=0.05).sort((a,b)=>a.d-b.d);}
function plSvcName(x){const s=String(x.svc||'').trim();if(s&&!/^Job |^R\d/.test(s))return s;return String(x.type||'Service').replace(/ Service$/,'');}
function plTable(cid,m){const L=plVisits(cid,m);if(!L.length)return '<div style="font-size:0.74rem;color:#8a8a8a;margin-top:0.5rem;">No visits yet this month.</div>';const f=x=>{const d=x.d;return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0');};let tr=0,tc=0;const th='style="text-align:left;font-weight:600;font-size:0.6rem;letter-spacing:0.08em;color:#8a6a3d;padding:0.3rem 0.25rem;border-bottom:1px solid #E3DED4;"';const td='style="padding:0.35rem 0.25rem;border-bottom:1px solid #F0ECE4;vertical-align:top;"';
 const rows=L.map(x=>{const c=plVisitH(x);tr+=x.hours;tc+=c;const min=c>x.hours+0.001;return '<tr><td '+td+'>'+f(x)+'</td><td '+td+'>'+staffEsc(plSvcName(x))+'</td><td '+td+' align="right">'+mgH(x.hours)+'</td><td '+td+' align="right"><b>'+mgH(c)+'</b>'+(min?'<div style="font-size:0.6rem;color:#8a8a8a;">1h minimum</div>':'')+'</td></tr>';}).join('');
 return '<div style="overflow-x:auto;margin-top:0.6rem;"><table style="width:100%;border-collapse:collapse;font-size:0.74rem;"><thead><tr><th '+th+'>DATE</th><th '+th+'>SERVICE</th><th '+th+' style="text-align:right;font-weight:600;font-size:0.6rem;letter-spacing:0.08em;color:#8a6a3d;padding:0.3rem 0.25rem;border-bottom:1px solid #E3DED4;">REAL</th><th '+th+' style="text-align:right;font-weight:600;font-size:0.6rem;letter-spacing:0.08em;color:#8a6a3d;padding:0.3rem 0.25rem;border-bottom:1px solid #E3DED4;">COUNTED</th></tr></thead><tbody>'+rows+'<tr><td colspan="2" style="padding:0.4rem 0.25rem;font-weight:600;">Total ('+L.length+' visit'+(L.length===1?'':'s')+')</td><td align="right" style="padding:0.4rem 0.25rem;">'+mgH(tr)+'</td><td align="right" style="padding:0.4rem 0.25rem;font-weight:600;">'+mgH(tc)+'</td></tr></tbody></table></div>';}
/* ===== v300 Planned x achieved: monthly goals (new clients, clients served, service hours, billing with GST, revenue after GST), each month its own plan ===== */

function pdbMK(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');}
function pdbMLabel(k){const [y,m]=k.split('-');return new Date(+y,+m-1,1).toLocaleDateString('en-AU',{month:'short',year:'numeric'});}
function pdbGoal(k){const G=mgSet||{};const g=n=>lnNum(G['Goal|'+k+'|'+n]);const o={newC:g('New'),served:g('Served'),hours:g('Hours'),billing:g('Billing')};o.revenue=o.billing?Math.round(o.billing/1.1*100)/100:0;o.any=!!(o.newC||o.served||o.hours||o.billing);return o;}
function pdbFirsts(){const T=pdbTest();const f={};const put=(c,t)=>{if(!c||!/^C[0-9]+$/.test(c)||T.indexOf(c)>=0||!t)return;if(!f[c]||t<f[c])f[c]=t;};(pdbWS||[]).forEach(x=>put(x.cid,x.t));(pdbTL||[]).forEach(x=>put(x.cid,x.d&&x.d.getTime()));pdbIncome().forEach(p=>put(p.clientId,p.d&&p.d.getTime()));return f;}
function pdbAch(a,b){const T=pdbTest();const R={a,b};const inc=pdbIncome().filter(p=>pdbIn(p.d,R));const billing=inc.reduce((s,p)=>s+p.amount,0);const gst=inc.reduce((s,p)=>s+p.gst,0);const W=(pdbWS||[]).filter(x=>pdbIn(x.t,R)&&T.indexOf(x.cid)<0).map(x=>({cid:x.cid,h:x.h})).concat((pdbTL||[]).filter(x=>pdbIn(x.d,R)&&T.indexOf(x.cid)<0).map(x=>({cid:x.cid,h:x.h})));const served=new Set(W.map(x=>x.cid).concat(inc.map(p=>p.clientId)).filter(c=>c&&/^C[0-9]+$/.test(c))).size;const hours=W.reduce((s,x)=>s+x.h,0);const F=pdbFirsts();const newC=Object.keys(F).filter(c=>F[c]>=a.getTime()&&F[c]<=b.getTime()).length;return {billing,revenue:billing-gst,served,hours,newC};}
function pdbMonthRange(k){const [y,m]=k.split('-').map(Number);return [new Date(y,m-1,1),new Date(y,m,1,0,0,0,-1)];}
function pdbGoalHtml(X){const M=v=>v<0?'-'+lnMoney(-v):lnMoney(v);const head='<div style="font-size:0.6rem;letter-spacing:0.18em;color:#8a6a3d;">PLANNED X ACHIEVED · ';const box=c=>'<div style="background:#fff;border:1px solid #E3DED4;border-left:4px solid #1A1A1A;border-radius:10px;padding:0.7rem;margin-bottom:0.6rem;">'+c+'</div>';
 const st=(a,p,el,past)=>{if(!p)return {t:'no goal',c:'#8a8a8a',pc:''};const pc=Math.round(a/p*100);if(pc>=100)return {t:'reached',c:'#2E7D32',pc};if(past)return {t:'not reached',c:'#B03A2E',pc};return pc/100>=el-0.05?{t:'on track',c:'#B8875A',pc}:{t:'behind',c:'#B03A2E',pc};};
 const rows=[['New clients','newC',v=>String(v)],['Clients served','served',v=>String(v)],['Service hours','hours',v=>mgH(v)],['Billing (with GST)','billing',M],['Revenue (after GST)','revenue',M]];
 if(pdbP==='M'){const k=pdbMK(X.R.a);const g=pdbGoal(k);const A=pdbAch(X.R.a,X.R.b);const now=Date.now();const el=Math.max(0,Math.min(1,(now-X.R.a.getTime())/(X.R.b.getTime()-X.R.a.getTime())));const past=now>X.R.b.getTime();
  if(!g.any)return box(head+wnEsc(String(X.R.l).toUpperCase())+'</div><div style="font-size:0.74rem;color:#8a8a8a;margin-top:0.35rem;">No plan for this month yet. Add it below in SET GOALS.</div>');
  const th='style="font-size:0.56rem;letter-spacing:0.08em;color:#8a6a3d;font-weight:600;padding:0.3rem 0.2rem;border-bottom:1px solid #E3DED4;text-align:right;"';
  return box(head+wnEsc(String(X.R.l).toUpperCase())+'</div><table style="width:100%;border-collapse:collapse;font-size:0.74rem;margin-top:0.35rem;"><thead><tr><th '+th.replace('text-align:right','text-align:left')+'>GOAL</th><th '+th+'>PLANNED</th><th '+th+'>ACHIEVED</th><th '+th+'>%</th></tr></thead><tbody>'+rows.map(r=>{const s2=st(A[r[1]],g[r[1]],el,past);return '<tr><td style="padding:0.4rem 0.2rem;border-bottom:1px solid #F0ECE4;">'+r[0]+'</td><td align="right" style="padding:0.4rem 0.2rem;border-bottom:1px solid #F0ECE4;color:#6b6b6b;">'+(g[r[1]]?r[2](g[r[1]]):'-')+'</td><td align="right" style="padding:0.4rem 0.2rem;border-bottom:1px solid #F0ECE4;font-weight:600;">'+r[2](A[r[1]])+'</td><td align="right" style="padding:0.4rem 0.2rem;border-bottom:1px solid #F0ECE4;color:'+s2.c+';white-space:nowrap;">'+(s2.pc!==''?s2.pc+'%':'')+'<div style="font-size:0.58rem;">'+s2.t+'</div></td></tr>';}).join('')+'</tbody></table>'+(past?'':'<div style="font-size:0.62rem;color:#8a8a8a;margin-top:0.35rem;">'+Math.round(el*100)+'% of the month has passed.</div>'));}
 if(pdbP==='Y'){const y=X.R.a.getFullYear();const ks=[];for(let m=1;m<=12;m++)ks.push(y+'-'+String(m).padStart(2,'0'));const use=ks.filter(k=>pdbGoal(k).any||(pdbMonthRange(k)[0]<=new Date()&&pdbMonthRange(k)[0]>=new Date(2026,3,1)));if(!use.length)return box(head+y+'</div><div style="font-size:0.74rem;color:#8a8a8a;margin-top:0.35rem;">No plan yet. Add each month in SET GOALS.</div>');
  const th='style="font-size:0.54rem;letter-spacing:0.06em;color:#8a6a3d;font-weight:600;padding:0.3rem 0.15rem;border-bottom:1px solid #E3DED4;text-align:right;"';const cell=(a,p,f)=>{const pc=p?Math.round(a/p*100):null;const c=pc==null?'#1A1A1A':pc>=100?'#2E7D32':'#B03A2E';return '<td align="right" style="padding:0.35rem 0.15rem;border-bottom:1px solid #F0ECE4;white-space:nowrap;"><b style="color:'+c+';">'+f(a)+'</b><div style="font-size:0.6rem;color:#8a8a8a;">'+(p?'of '+f(p):'no goal')+'</div></td>';};
  let tA={newC:0,served:0,hours:0,billing:0,revenue:0},tP={newC:0,served:0,hours:0,billing:0,revenue:0};const body=use.map(k=>{const [a,b]=pdbMonthRange(k);const A=pdbAch(a,b);const g=pdbGoal(k);Object.keys(tA).forEach(n=>{if(g[n]){tA[n]+=A[n];tP[n]+=g[n];}});return '<tr><td style="padding:0.35rem 0.15rem;border-bottom:1px solid #F0ECE4;">'+pdbMLabel(k).split(' ')[0]+'</td>'+cell(A.newC,g.newC,v=>String(v))+cell(A.served,g.served,v=>String(v))+cell(A.hours,g.hours,v=>Math.round(v)+'h')+cell(A.billing,g.billing,v=>'$'+Math.round(v).toLocaleString('en-AU'))+'</tr>';}).join('');
  return box(head+y+'</div><div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:0.72rem;margin-top:0.35rem;"><thead><tr><th '+th.replace('text-align:right','text-align:left')+'>MONTH</th><th '+th+'>NEW</th><th '+th+'>SERVED</th><th '+th+'>HOURS</th><th '+th+'>BILLING</th></tr></thead><tbody>'+body+'<tr style="font-weight:600;"><td style="padding:0.4rem 0.15rem;">Total</td>'+cell(tA.newC,tP.newC,v=>String(v))+'<td></td>'+cell(tA.hours,tP.hours,v=>Math.round(v)+'h')+cell(tA.billing,tP.billing,v=>'$'+Math.round(v).toLocaleString('en-AU'))+'</tr></tbody></table></div><div style="font-size:0.62rem;color:#8a8a8a;margin-top:0.35rem;">Green: goal reached. Red: below the goal. Total compares only the months that have a goal. Revenue (after GST) is in the MONTH view.</div>');}
 if(pdbP==='W')return box(head+'GOALS ARE MONTHLY</div><div style="font-size:0.74rem;color:#8a8a8a;margin-top:0.35rem;">Tap MONTH or YEAR to compare planned and achieved.</div>');return '';}
function pdbGoalForm(){const now=new Date();const ks=[];for(let i=-2;i<=9;i++){const d=new Date(now.getFullYear(),now.getMonth()+i,1);ks.push(pdbMK(d));}if(!pdbGM)pdbGM=pdbMK(now);const g=pdbGoal(pdbGM);const inp=(id,l,v,st)=>'<div style="display:flex;align-items:center;gap:0.4rem;margin:0.3rem 0;"><span style="flex:1;font-size:0.78rem;">'+l+'</span><input type="number" step="'+(st||'1')+'" id="pdbG_'+id+'" value="'+(v||'')+'" style="width:6rem;margin:0;"></div>';
 return '<details id="pdbGoalsD" style="margin-top:1rem;"><summary style="font-size:0.6rem;letter-spacing:0.18em;color:#8a6a3d;cursor:pointer;">SET GOALS (PLANNED, PER MONTH)</summary><div style="margin:0.5rem 0;"><select id="pdbGMsel" onchange="pdbGM=this.value;pdbPaint();" style="margin:0;">'+ks.map(k=>'<option value="'+k+'"'+(k===pdbGM?' selected':'')+'>'+pdbMLabel(k)+(pdbGoal(k).any?' ✓':'')+'</option>').join('')+'</select></div>'+inp('New','New clients',g.newC)+inp('Served','Clients served',g.served)+inp('Hours','Service hours',g.hours,'0.5')+inp('Billing','Billing with GST ($)',g.billing)+'<div style="font-size:0.7rem;color:#8a8a8a;margin:0.2rem 0 0.4rem;">Revenue after GST is calculated from billing: '+(g.billing?lnMoney(g.revenue):'-')+'</div><button type="button" class="btn btn-sm" style="width:auto;margin:0;" onclick="pdbGoalSave()">SAVE '+pdbMLabel(pdbGM).toUpperCase()+'</button></details>';}
function pdbGoalSave(){const k=pdbGM||pdbMK(new Date());[['New','New'],['Served','Served'],['Hours','Hours'],['Billing','Billing']].forEach(([id,n])=>{const i=document.getElementById('pdbG_'+id);if(!i)return;const key='Goal|'+k+'|'+n;if(String(i.value)!==String(lnNum((mgSet||{})[key])||''))mgSetSave(key,i.value);});pdbPaint();}
/* ===== v306 Client PROFILE card as in the approved preview: health, preferences, house, routine, pet, access and history tiles (always shown, tap to add or edit); profile window restyled (rounded, coloured fields) ===== */

async function cprfGetFull(cid){if(cprfFullAt[cid]&&Date.now()-cprfFullAt[cid]<120000)return;cprfFullAt[cid]=Date.now();try{const j=await xeroCall('supplyAct',{act:'cprof',op:'get',clientId:cid});if(j&&j.success){cprfFull[cid]=j;cpData[cid]=Object.assign({},cpData[cid]||{},j.profile||{});}}catch(e){cprfFullAt[cid]=0;}try{const e=document.getElementById('cprfProf');if(e)e.dataset.h='';cprfPaint();}catch(e){}}
function cprfEdit(cid){try{const p=cpOpen(cid);Promise.resolve(p).then(()=>{const e=document.getElementById('cpEditBox');if(e&&!e.innerHTML)cpEdit(cid);});}catch(e){}}
