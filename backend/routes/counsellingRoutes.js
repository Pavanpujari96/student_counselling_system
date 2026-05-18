const express = require('express');
const Session = require('../models/Session');
const Student = require('../models/Student');
const { sendMail } = require('../utils/mailer');

const router = express.Router();

function ensureAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ message: 'Unauthorized' });
}

router.post('/book', ensureAuth, async (req, res) => {
  try {
    const { datetime } = req.body;
    const when = new Date(datetime);
    if (isNaN(when.getTime())) return res.status(400).json({ message: 'Invalid datetime' });

    const session = await Session.create({ student: req.session.userId, datetime: when });

    // Send email notification to the student (best-effort)
    try {
      const student = await Student.findById(req.session.userId).select('name email');
      if (student && student.email) {
        const whenLocal = when.toLocaleString();
        const subject = 'Counselling Session Booked';
        const text = `Hello ${student.name || 'Student'},\n\nYour counselling session has been booked for ${whenLocal}.\n\nRegards,\nCounselling Office`;
        const html = `<p>Hello ${student.name || 'Student'},</p><p>Your counselling session has been booked for <strong>${whenLocal}</strong>.</p><p>Regards,<br/>Counselling Office</p>`;
        await sendMail(student.email, subject, text, html);
      }
    } catch (notifyErr) {
      console.warn('Failed to send booking notification:', notifyErr && notifyErr.message ? notifyErr.message : notifyErr);
    }

    return res.status(201).json({ message: 'Session booked', session });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.get('/all', ensureAuth, async (req, res) => {
  try {
    if (req.session.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
    const sessions = await Session.find().populate('student', 'name email rollNumber');
    return res.json(sessions);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.post('/feedback', ensureAuth, async (req, res) => {
  try {
    const { sessionId, feedback } = req.body;
    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.student.toString() !== req.session.userId && req.session.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
    session.feedback = feedback;
    session.status = 'completed';
    await session.save();
    return res.json({ message: 'Feedback saved' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
