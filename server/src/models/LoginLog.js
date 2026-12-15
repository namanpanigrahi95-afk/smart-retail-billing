// LoginLog = every login attempt (success or failure) for the security audit screen
const mongoose = require('mongoose');

const loginLogSchema = new mongoose.Schema(
  {
    email: String,
    success: Boolean,
    reason: String, // "OK", "Wrong password", "Account disabled", ...
    ip: String,
    userAgent: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('LoginLog', loginLogSchema);
