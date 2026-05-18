const express = require('express');
const bcrypt = require('bcrypt');
const Student = require('../models/Student');

const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { name, email, rollNumber, password, department, semester } = req.body;
    if (!name || !email || !rollNumber || !password || !department || !semester) {
      return res.status(400).json({ message: 'All fields are required' });
    }
    const existing = await Student.findOne({ $or: [{ email }, { rollNumber }] });
    if (existing) return res.status(409).json({ message: 'Email or Roll Number already exists' });

    const passwordHash = await bcrypt.hash(password, 10);
    const student = await Student.create({
      name, email, rollNumber, passwordHash, department, semester: Number(semester)
    });

    return res.status(201).json({ message: 'Registered successfully', id: student._id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await Student.findOne({ email });
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

    req.session.userId = user._id.toString();
    req.session.role = user.role;
    return res.json({ message: 'Login successful', id: user._id, role: user.role });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('scs.sid');
    res.json({ message: 'Logged out' });
  });
});

module.exports = router;
