// /api/auth  -> login and "who am I"
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const LoginLog = require('../models/LoginLog');
const { requireAuth } = require('../middleware/auth');

// POST /api/auth/login  { email, password }
router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  const password = String(req.body.password || '');
  const log = (success, reason) =>
    LoginLog.create({ email, success, reason, ip: req.ip, userAgent: req.get('user-agent') || '' });

  const user = await User.findOne({ email });
  if (!user) {
    await log(false, 'Unknown email');
    return res.status(401).json({ message: 'Wrong email or password' });
  }
  const ok = await bcrypt.compare(password, user.passwordHash); // compares with the stored hash
  if (!ok) {
    await log(false, 'Wrong password');
    return res.status(401).json({ message: 'Wrong email or password' });
  }
  if (!user.active) {
    await log(false, 'Account disabled');
    return res.status(403).json({ message: 'This account has been disabled by the admin' });
  }

  await log(true, 'OK');
  // The token proves who the user is on every next request. Valid for 12 hours.
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, user });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

module.exports = router;
