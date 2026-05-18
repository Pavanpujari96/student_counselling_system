const mongoose = require('mongoose');

const GPASchema = new mongoose.Schema({
  semester: { type: Number, required: true },
  gpa: { type: Number, required: true },
  marksCardUrl: { type: String, required: false }
}, { _id: false });

const CIESchema = new mongoose.Schema({
  semester: { type: Number, required: true },
  subjectId: { type: String, required: false },
  subjectName: { type: String, required: false },
  cie1: { type: Number, required: true, min: 0, max: 40 },
  cie2: { type: Number, required: true, min: 0, max: 40 },
  see: { type: Number, required: false, min: 0, max: 60 },
  eligible: { type: Boolean, required: true, default: false }
}, { _id: false });

const StudentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  rollNumber: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  department: { type: String, required: true },
  semester: { type: Number, required: true, min: 1, max: 8 },
  activityPoints: { type: Number, default: 0, min: 0, max: 100 },
  gpas: { type: [GPASchema], default: [] },
  cies: { type: [CIESchema], default: [] },
  counsellingRequired: { type: Boolean, default: false },
  role: { type: String, enum: ['student', 'admin'], default: 'student' }
}, { timestamps: true });

module.exports = mongoose.model('Student', StudentSchema);
