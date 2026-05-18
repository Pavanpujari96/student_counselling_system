const express = require('express');
const Student = require('../models/Student');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const router = express.Router();

// ensure uploads directory exists
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    const safeExt = ext.substring(0, 8);
    const sem = (req.body.semester || 'x').toString();
    cb(null, `${req.session.userId || 'user'}_sem${sem}_${Date.now()}${safeExt}`);
  }
});
const upload = multer({ storage });

function ensureAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ message: 'Unauthorized' });
}

router.get('/:id', ensureAuth, async (req, res) => {
  try {
    if (req.params.id !== req.session.userId && req.session.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const student = await Student.findById(req.params.id).select('-passwordHash');
    if (!student) return res.status(404).json({ message: 'Not found' });
    return res.json(student);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id/activity', ensureAuth, async (req, res) => {
  try {
    const { activityPoints } = req.body;
    if (req.params.id !== req.session.userId && req.session.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: 'Not found' });
    student.activityPoints = Math.max(0, Math.min(100, Number(activityPoints)));
    // counselling rule for points
    if (student.semester >= 8 && student.activityPoints < 50) {
      student.counsellingRequired = true;
    }
    await student.save();
    return res.json({ message: 'Updated', activityPoints: student.activityPoints, counsellingRequired: student.counsellingRequired });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id/gpa', ensureAuth, async (req, res) => {
  try {
    const { semester, gpa } = req.body;
    if (req.params.id !== req.session.userId && req.session.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const s = await Student.findById(req.params.id);
    if (!s) return res.status(404).json({ message: 'Not found' });
    const sem = Number(semester);
    const value = Number(gpa);
    const idx = s.gpas.findIndex(x => x.semester === sem);
    if (idx >= 0) s.gpas[idx].gpa = value; else s.gpas.push({ semester: sem, gpa: value });
    if (value < 6.0) s.counsellingRequired = true;
    await s.save();
    return res.json({ message: 'GPA updated', gpas: s.gpas, counsellingRequired: s.counsellingRequired });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// Upload GPA marks card and attach to semester record
router.post('/:id/gpa-card', ensureAuth, upload.single('file'), async (req, res) => {
  try {
    const { semester } = req.body;
    if (req.params.id !== req.session.userId && req.session.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const s = await Student.findById(req.params.id);
    if (!s) return res.status(404).json({ message: 'Not found' });
    const sem = Number(semester);
    if (!Number.isFinite(sem) || sem < 1 || sem > 8) return res.status(400).json({ message: 'Invalid semester' });
    if (!req.file) return res.status(400).json({ message: 'File is required' });
    const url = `/uploads/${req.file.filename}`;
    const idx = s.gpas.findIndex(x => x.semester === sem);
    if (idx >= 0) {
      s.gpas[idx].marksCardUrl = url;
    } else {
      s.gpas.push({ semester: sem, gpa: 0, marksCardUrl: url });
    }
    await s.save();
    return res.json({ message: 'Marks card uploaded', semester: sem, marksCardUrl: url, gpas: s.gpas });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id/cie', ensureAuth, async (req, res) => {
  try {
    const { semester, subjectId, subjectName, cie1, cie2, see } = req.body;
    if (req.params.id !== req.session.userId && req.session.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const s = await Student.findById(req.params.id);
    if (!s) return res.status(404).json({ message: 'Not found' });
    const sem = Number(semester);
    const sid = String(subjectId || '').trim();
    const sname = String(subjectName || '').trim();
    const v1 = Number(cie1);
    const v2 = Number(cie2);
    const vSee = see === undefined || see === null || see === '' ? undefined : Number(see);
    if (!Number.isFinite(sem) || sem < 1 || sem > 8) return res.status(400).json({ message: 'Invalid semester' });
    if (!sid || !sname) return res.status(400).json({ message: 'subjectId and subjectName are required' });
    if (!Number.isFinite(v1) || v1 < 0 || v1 > 40) return res.status(400).json({ message: 'Invalid CIE1 (0-40)' });
    if (!Number.isFinite(v2) || v2 < 0 || v2 > 40) return res.status(400).json({ message: 'Invalid CIE2 (0-40)' });
    if (vSee !== undefined && (!Number.isFinite(vSee) || vSee < 0 || vSee > 60)) return res.status(400).json({ message: 'Invalid SEE (0-60)' });
    const eligible = (v1 + v2) >= 20;
    const idx = s.cies.findIndex(x => x.semester === sem && x.subjectId === sid);
    if (idx >= 0) {
      s.cies[idx].cie1 = v1;
      s.cies[idx].cie2 = v2;
      s.cies[idx].eligible = eligible;
      s.cies[idx].subjectName = sname;
      if (vSee !== undefined) s.cies[idx].see = vSee;
    } else {
      const rec = { semester: sem, subjectId: sid, subjectName: sname, cie1: v1, cie2: v2, eligible };
      if (vSee !== undefined) rec.see = vSee;
      s.cies.push(rec);
    }
    await s.save();
    return res.json({ message: 'CIE updated', cies: s.cies, semester: sem, subjectId: sid, subjectName: sname, eligible, see: vSee });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

// simple admin route to get all students
router.get('/', ensureAuth, async (req, res) => {
  try {
    if (req.session.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
    const list = await Student.find().select('-passwordHash');
    return res.json(list);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
