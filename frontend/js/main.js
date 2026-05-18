// Redirect to server when opened from file:// to ensure same-origin cookies
if (typeof location !== 'undefined' && location.protocol === 'file:') {
  const file = location.pathname.split(/[\\/]/).pop() || '';
  location.href = 'http://localhost:3000/' + file;
}
// Also, if not on port 3000, force redirect to backend-hosted page to ensure cookies work
if (typeof location !== 'undefined' && location.protocol.startsWith('http') && !location.host.endsWith(':3000')) {
  const file = location.pathname.split(/[\\/]/).pop() || '';
  location.href = 'http://localhost:3000/' + file;
}
// Decide API base: if not on port 3000, call backend explicitly
const API_BASE = (typeof location !== 'undefined' && (location.host.endsWith(':3000'))) ? '' : 'http://localhost:3000';
async function fetchJSON(url, options = {}) {
  const res = await fetch(url, options);
  let bodyText = '';
  try {
    // Try JSON first
    return await res.json();
  } catch (_) {
    try {
      // Fallback to text to expose server errors/HTML
      bodyText = await res.text();
    } catch (__) {
      bodyText = '';
    }
    return { ok: res.ok, status: res.status, message: bodyText || 'No response body' };
  }
}

const API = {
  base: '', // same origin
  async register(data) {
    return fetchJSON(`${API_BASE}/api/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data), credentials: 'include'
    });
  },
  async login(data) {
    return fetchJSON(`${API_BASE}/api/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data), credentials: 'include'
    });
  }
};

(() => {
  const reg = document.getElementById('registerForm');
  if (reg) {
    reg.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('name').value.trim(),
        email: document.getElementById('email').value.trim(),
        rollNumber: document.getElementById('rollNumber').value.trim(),
        password: document.getElementById('password').value,
        department: document.getElementById('department').value.trim(),
        semester: Number(document.getElementById('semester').value)
      };
      const out = await API.register(payload);
      alert(out.message || 'Done');
      if (out.message && out.message.includes('Registered')) {
        location.href = 'login.html';
      }
    });
  }

  const log = document.getElementById('loginForm');
  if (log) {
    log.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        email: document.getElementById('email').value.trim(),
        password: document.getElementById('password').value
      };
      const out = await API.login(payload);
      if (out.id) {
        localStorage.setItem('scs_user', out.id);
        if (out.role === 'admin') {
          location.href = 'admin.html';
        } else {
          location.href = 'dashboard.html';
        }
      } else {
        alert(out.message || 'Login failed');
      }
    });
  }
})();
