const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

function signToken(payload) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');
  return jwt.sign(payload, secret, { expiresIn: '30d' });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

// অ্যাডমিন লগইন চেক — Authorization: Bearer <token>
function requireAdmin() {
  return async (req, res, next) => {
    try {
      const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) return res.status(401).json({ error: 'অ্যাডমিন লগইন করুন' });
      const data = verifyToken(token);
      if (data.kind !== 'admin') return res.status(403).json({ error: 'অ্যাডমিন লগইন লাগবে' });
      const admin = await Admin.findById(data.id);
      if (!admin) return res.status(401).json({ error: 'অ্যাডমিন পাওয়া যায়নি' });
      req.admin = admin;
      next();
    } catch (e) {
      return res.status(401).json({ error: 'লগইন সেশন শেষ হয়েছে, আবার লগইন করুন' });
    }
  };
}

module.exports = { signToken, verifyToken, requireAdmin };
