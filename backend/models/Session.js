const mongoose = require('mongoose');

const SessionSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  datetime: { type: Date, required: true },
  status: { type: String, enum: ['booked', 'completed', 'cancelled'], default: 'booked' },
  feedback: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Session', SessionSchema);
