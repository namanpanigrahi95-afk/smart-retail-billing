// Admin-only endpoints: dashboard, staff, login logs, AI
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const LoginLog = require('../models/LoginLog');
const { getDashboard, getSalesSummary } = require('../services/stats');
const { aiInsights, aiChat } = require('../services/ai');

// GET /api/dashboard
router.get('/dashboard', async (_req, res) => res.json(await getDashboard()));

// ----- Staff -----
router.get('/users', async (_req, res) => res.json(await User.find().sort({ createdAt: 1 })));

router.post('/users', async (req, res) => {
  const { name, email, password, role = 'cashier' } = req.body;
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ message: 'Name, email and a password of at least 6 characters are required' });
  try {
    const user = await User.create({
      name,
      email,
      role: role === 'admin' ? 'admin' : 'cashier',
      passwordHash: await bcrypt.hash(password, 10),
    });
    res.status(201).json(user);
  } catch (e) {
    res.status(400).json({ message: e.code === 11000 ? 'Email already registered' : e.message });
  }
});

// PATCH /api/users/:id  { active: false }
router.patch('/users/:id', async (req, res) => {
  if (String(req.params.id) === String(req.user._id))
    return res.status(400).json({ message: "You can't change your own account here" });
  const update = {};
  if (typeof req.body.active === 'boolean') update.active = req.body.active;
  if (['admin', 'cashier'].includes(req.body.role)) update.role = req.body.role;
  const user = await User.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user);
});

// ----- Security log -----
router.get('/logs', async (_req, res) => res.json(await LoginLog.find().sort({ createdAt: -1 }).limit(100)));

// ----- AI -----
router.post('/ai/insights', async (_req, res) => res.json(await aiInsights(await getSalesSummary())));
router.post('/ai/chat', async (req, res) => {
  if (!req.body.question) return res.status(400).json({ message: 'Ask a question' });
  res.json(await aiChat(await getSalesSummary(), req.body.question, req.body.history || []));
});

module.exports = router;
