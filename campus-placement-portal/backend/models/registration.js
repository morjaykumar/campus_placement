const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
  studentEmail: {
    type: String,
    required: true
  },
  studentName: {
    type: String,
    required: true
  },
  enrollment: {
    type: String,
    required: true
  },
  companyName: {
    type: String,
    required: true
  },
  cgpa: {
    type: Number,
    required: true
  },
  backlogs: {
    type: Number,
    required: true,
    default: 0
  },
  resumeLink: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected'],
    default: 'pending'
  },
  stage: {
    type: String,
    enum: ['applied', 'written_test', 'technical_interview', 'hr_round', 'offered', 'rejected'],
    default: 'applied'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Registration', registrationSchema);
