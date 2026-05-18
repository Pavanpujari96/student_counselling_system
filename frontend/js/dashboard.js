// Redirect to server when opened from file:// to ensure same-origin cookies
if (typeof location !== 'undefined' && location.protocol === 'file:') {
  const file = location.pathname.split(/[\\/]/).pop() || '';
  location.href = 'http://localhost:3000/' + file;
}
const API_BASE = (typeof location !== 'undefined' && (location.host.endsWith(':3000'))) ? '' : 'http://localhost:3000';
async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  try {
    return await res.json();
  } catch (_) {
    let text = '';
    try { text = await res.text(); } catch (__) { text = ''; }
    return { ok: res.ok, status: res.status, message: text || 'No response body' };
  }
}
const API = {
  async getMe() {
    const id = localStorage.getItem('scs_user');
    return fetchJSON(`${API_BASE}/api/student/${id}`, { credentials: 'include' });
  },
  async updateActivity(points) {
    const id = localStorage.getItem('scs_user');
    return fetchJSON(`${API_BASE}/api/student/${id}/activity`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activityPoints: Number(points) }), credentials: 'include'
    });
  },
  async updateGPA(semester, gpa) {
    const id = localStorage.getItem('scs_user');
    return fetchJSON(`${API_BASE}/api/student/${id}/gpa`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ semester: Number(semester), gpa: Number(gpa) }), credentials: 'include'
    });
  },
  async bookSession(datetime, description) {
    return fetchJSON(`${API_BASE}/api/session/book`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ datetime, description }), credentials: 'include'
    });
  },
  async feedback(sessionId, feedback) {
    return fetchJSON(`${API_BASE}/api/session/feedback`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, feedback }), credentials: 'include'
    });
  },
  async logout() {
    return fetchJSON(`${API_BASE}/api/logout`, { method: 'POST', credentials: 'include' });
  }
};

(async () => {
  const info = document.getElementById('userInfo');
  const me = await API.getMe();
  if (!me || me.message) {
    alert('Please login again');
    location.href = 'login.html';
    return;
  }
  info.innerHTML = `
    <p><strong>Name:</strong> ${me.name}</p>
    <p><strong>Email:</strong> ${me.email}</p>
    <p><strong>Roll No:</strong> ${me.rollNumber}</p>
    <p><strong>Department:</strong> ${me.department}</p>
    <p><strong>Semester:</strong> ${me.semester}</p>
    <p><strong>Activity Points:</strong> ${me.activityPoints}</p>
    <p><strong>Counselling Required:</strong> ${me.counsellingRequired ? 'Yes' : 'No'}</p>
    <p><strong>GPAs:</strong> ${(me.gpas||[]).map(x=>`S${x.semester}:${x.gpa}`).join(', ')}</p>
  `;

  const reportDiv = document.getElementById('semesterReport');
  const genBtn = document.getElementById('generateReportBtn');
  const reportNote = document.getElementById('reportNote');
  const reportMaxSemInput = document.getElementById('reportMaxSem');
  const gpaCardSemInput = document.getElementById('gpaCardSemester');
  const gpaCardFileInput = document.getElementById('gpaCardFile');
  const gpaCardUploadBtn = document.getElementById('gpaCardUploadBtn');
  const gpaCardStatus = document.getElementById('gpaCardStatus');

  // Handle GPA marks card upload (per semester)
  if (gpaCardUploadBtn) {
    gpaCardUploadBtn.addEventListener('click', async () => {
      const sem = Number(gpaCardSemInput?.value || 0);
      const file = gpaCardFileInput?.files?.[0];
      const id = (localStorage.getItem('scs_user') || '').trim();
      if (!Number.isFinite(sem) || sem < 1 || sem > 8) { alert('Enter a valid semester (1-8)'); return; }
      if (!file) { alert('Please choose a file'); return; }
      if (!id) { alert('Please login again'); location.href = 'login.html'; return; }
      const fd = new FormData();
      fd.append('semester', String(sem));
      fd.append('file', file);
      if (gpaCardStatus) gpaCardStatus.textContent = 'Uploading...';
      try {
        const res = await fetch(`${API_BASE}/api/student/${id}/gpa-card`, { method: 'POST', body: fd, credentials: 'include' });
        let out; try { out = await res.json(); } catch (_) { out = {}; }
        if (res.status === 401) { alert('Session expired. Please login again.'); location.href = 'login.html'; return; }
        if (res.status === 403) { throw new Error(out.message || 'Forbidden: you cannot upload for this student'); }
        if (!res.ok) throw new Error(out.message || `Upload failed (${res.status})`);
        alert(out.message || 'Uploaded');
        // Update local gpas
        if (!Array.isArray(me.gpas)) me.gpas = [];
        const idx = me.gpas.findIndex(x => Number(x.semester) === Number(out.semester));
        if (idx >= 0) {
          me.gpas[idx] = { ...me.gpas[idx], marksCardUrl: out.marksCardUrl };
        } else {
          me.gpas.push({ semester: Number(out.semester), gpa: 0, marksCardUrl: out.marksCardUrl });
        }
        renderReport();
        if (gpaCardStatus) gpaCardStatus.textContent = 'Uploaded';
      } catch (e) {
        if (gpaCardStatus) gpaCardStatus.textContent = 'Failed';
        alert(e && e.message ? e.message : 'Upload failed');
      }
    });
  }

  function getMaxSem() {
    const v = Number(reportMaxSemInput?.value || 8);
    return Math.min(8, Math.max(1, Number.isFinite(v) ? v : 8));
  }

  function renderReport() {
    if (!reportDiv) return;
    const gpas = (me.gpas || []).slice().sort((a,b)=>a.semester-b.semester);
    const gpaMap = new Map(gpas.map(x => [Number(x.semester), Number(x.gpa)]));
    const gpaCardMap = new Map(gpas.map(x => [Number(x.semester), (x.marksCardUrl || '')]));
    let rows = '';
    const maxSem = getMaxSem();
    let sum = 0, count = 0;
    for (let s = 1; s <= maxSem; s++) {
      const g = gpaMap.get(s);
      if (Number.isFinite(g)) { sum += g; count += 1; }
      const card = gpaCardMap.get(s);
      rows += `
        <tr>
          <td>S${s}</td>
          <td>${Number.isFinite(g) ? g.toFixed(2) : '-'}</td>
          <td>${card ? `<a href="${card}" target="_blank">View</a>` : '-'}</td>
        </tr>`;
    }
    // Build inline previews for available marks cards up to selected semester
    let previews = '';
    for (let s = 1; s <= maxSem; s++) {
      const card = gpaCardMap.get(s);
      if (!card) continue;
      const lower = card.toLowerCase();
      const isImg = /\.(png|jpg|jpeg|gif|webp)$/i.test(lower);
      const isPdf = /\.(pdf)$/i.test(lower);
      previews += `
        <div class="card" style="margin-top:10px;">
          <h4 style="margin:0 0 8px;">S${s} Marks Card</h4>
          ${isImg ? `<img src="${card}" alt="S${s} Marks Card" style="max-width:100%;height:auto;border:1px solid #eee;border-radius:6px;" />` : ''}
          ${isPdf ? `<iframe src="${card}" style="width:100%;height:480px;border:1px solid #eee;border-radius:6px;"></iframe>` : ''}
          ${(!isImg && !isPdf) ? `<a href="${card}" target="_blank">Open Marks Card</a>` : ''}
        </div>`;
    }
    reportDiv.innerHTML = `
      <div class="table-responsive">
        <table class="marks-table">
          <thead>
            <tr>
              <th>Semester</th>
              <th>CGPA</th>
              <th>Marks Card</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
      ${previews ? `<div style="margin-top:12px;">${previews}</div>` : ''}`;
  }

  function openPrintableReport() {
    const w = window.open('about:blank', '_blank');
    if (!w) return;
    const gpas = (me.gpas || []).slice().sort((a,b)=>a.semester-b.semester);
    const gpaMap = new Map(gpas.map(x => [Number(x.semester), Number(x.gpa)]));
    let rows = '';
    const maxSem = getMaxSem();
    for (let s = 1; s <= maxSem; s++) {
      const g = gpaMap.get(s);
      const card = (me.gpas || []).find(x => Number(x.semester) === s)?.marksCardUrl || '';
      rows += `<tr><td>S${s}</td><td>${Number.isFinite(g) ? g.toFixed(2) : '-'}</td><td>${card ? `<a href='${card}' target='_blank'>View</a>` : '-'}</td></tr>`;
    }
    // Build printable previews (embed images, link PDFs)
    let previews = '';
    for (let s = 1; s <= maxSem; s++) {
      const card = (me.gpas || []).find(x => Number(x.semester) === s)?.marksCardUrl || '';
      if (!card) continue;
      const lower = card.toLowerCase();
      const isImg = /\.(png|jpg|jpeg|gif|webp)$/i.test(lower);
      const isPdf = /\.(pdf)$/i.test(lower);
      previews += `<div style="page-break-inside:avoid;margin-top:12px;"><h4>S${s} Marks Card</h4>${isImg ? `<img src='${card}' style='max-width:100%;height:auto;border:1px solid #eee;border-radius:6px;' />` : (isPdf ? `<div>PDF: <a href='${card}' target='_blank'>Open</a></div>` : `<a href='${card}' target='_blank'>Open</a>`)}</div>`;
    }
    w.document.write(`<!DOCTYPE html><html><head><title>Semester Report</title><style>body{font-family:Arial,Helvetica,sans-serif;padding:20px} table{width:100%;border-collapse:collapse} th,td{border:1px solid #ddd;padding:8px;text-align:center} th{background:#f5f5f5}</style></head><body><h2>Semester Report</h2><p><strong>${me.name}</strong> (${me.rollNumber}) - ${me.department}</p><table><thead><tr><th>Semester</th><th>CGPA</th><th>Marks Card</th></tr></thead><tbody>${rows}</tbody></table>${previews}</body></html>`);
    w.document.close();
    w.focus();
    w.print();
  }

  renderReport();
  if (reportMaxSemInput) reportMaxSemInput.addEventListener('change', () => renderReport());
  if (genBtn) genBtn.addEventListener('click', () => openPrintableReport());

  document.getElementById('activityForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = await API.updateActivity(document.getElementById('activityPoints').value);
    alert(out.message || 'Saved');
    location.reload();
  });

  // Removed CIE/SEE UI and handlers; report is GPA/CGPA based only
  document.getElementById('gpaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sem = document.getElementById('gpaSemester').value;
    const gpa = document.getElementById('gpaValue').value;
    const out = await API.updateGPA(sem, gpa);
    alert(out.message || 'Saved');
    // Update local GPAs and re-render report without reload
    if (!Array.isArray(me.gpas)) me.gpas = [];
    const gIdx = me.gpas.findIndex(x => Number(x.semester) === Number(sem));
    const gUpdated = { semester: Number(sem), gpa: Number(gpa) };
    if (gIdx >= 0) me.gpas[gIdx] = gUpdated; else me.gpas.push(gUpdated);
    renderReport();
  });

  document.getElementById('sessionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const dt = document.getElementById('sessionDatetime').value;
    const desc = document.getElementById('sessionDescription').value.trim();
    if (!desc) { alert('Please enter a short description'); return; }
    const out = await API.bookSession(dt, desc);
    alert(out.message || 'Booked');
    if (out.session && out.session._id) {
      const list = document.getElementById('sessionsList');
      list.innerHTML = `<p>Last booked session ID: <code>${out.session._id}</code></p>`;
    }
  });

  document.getElementById('feedbackForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('sessionId').value.trim();
    const fb = document.getElementById('feedbackText').value.trim();
    const out = await API.feedback(id, fb);
    alert(out.message || 'Saved');
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await API.logout();
    localStorage.removeItem('scs_user');
    location.href = 'index.html';
  });
})();
