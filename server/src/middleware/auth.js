// Middleware = small functions that run BEFORE a route.
// requireAuth: checks the login token. requireAdmin: only lets admins through.
const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Please log in' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET); // throws if fake or expired
    const user = await User.findById(payload.id);
    if (!user || !user.active) return res.status(401).json({ message: 'Account not active' });
    req.user = user; // the route can now use req.user
    next();
  } catch {
    return res.status(401).json({ message: 'Session expired, please log in again' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admins only' });
  next();
}

module.exports = { requireAuth, requireAdmin };
