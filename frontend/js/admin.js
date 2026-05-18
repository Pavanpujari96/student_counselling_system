// Redirect to server when opened from file:// to ensure same-origin cookies
if (typeof location !== 'undefined' && location.protocol === 'file:') {
  const file = location.pathname.split(/[\\/]/).pop() || '';
  location.href = 'http://localhost:3000/' + file;
}
const API = {
  async getStudents() {
    const res = await fetch('/api/student', { credentials: 'include' });
    return res.json();
  },
  async getSessions() {
    const res = await fetch('/api/session/all', { credentials: 'include' });
    return res.json();
  },
  async updatePoints(id, points) {
    const res = await fetch(`/api/student/${id}/activity`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activityPoints: Number(points) }), credentials: 'include'
    });
    return res.json();
  }
};

(async () => {
  const studentsDiv = document.getElementById('students');
  const sessionsDiv = document.getElementById('sessions');

  const students = await API.getStudents();
  if (Array.isArray(students)) {
    studentsDiv.innerHTML = students.map(s => `
      <div class="card">
        <p><strong>${s.name}</strong> (${s.rollNumber}) - ${s.email}</p>
        <p>Dept: ${s.department}, Sem: ${s.semester}</p>
        <p>Activity: ${s.activityPoints} | Counselling: ${s.counsellingRequired ? 'Yes' : 'No'}</p>
        <p>Id: <code>${s._id}</code></p>
      </div>
    `).join('');
  } else {
    studentsDiv.textContent = students.message || 'Failed to load students';
  }

  const sessions = await API.getSessions();
  if (Array.isArray(sessions)) {
    sessionsDiv.innerHTML = sessions.map(x => `
      <div class="card">
        <p><strong>Session:</strong> <code>${x._id}</code></p>
        <p><strong>Student:</strong> ${x.student?.name} (${x.student?.rollNumber})</p>
        <p><strong>Date:</strong> ${new Date(x.datetime).toLocaleString()}</p>
        <p><strong>Status:</strong> ${x.status}</p>
        <p><strong>Feedback:</strong> ${x.feedback || '-'}</p>
      </div>
    `).join('');
  } else {
    sessionsDiv.textContent = sessions.message || 'Failed to load sessions';
  }

  document.getElementById('adminPointsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('targetStudentId').value.trim();
    const pts = document.getElementById('targetPoints').value;
    const out = await API.updatePoints(id, pts);
    alert(out.message || 'Updated');
    location.reload();
  });
})();
