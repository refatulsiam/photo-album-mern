const express = require('express');
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const { signToken, requireAdmin } = require('../utils/auth');
const router = express.Router();

function normPhone(p) {
  return String(p || '').replace(/[\s-]/g, '').trim();
}
function validPhone(p) {
  return /^(\+?8801[3-9]\d{8}|01[3-9]\d{8})$/.test(p);
}

// সুপার অ্যাডমিন আছে কিনা — লগইন পেজে "প্রথম সুপার অ্যাডমিন বানান" বোতামটা
// শুধু তখনই দেখাবে যখন ডেটাবেজে কোনো অ্যাডমিন নেই।
router.get('/admin/setup-status', async (req, res) => {
  try {
    const count = await Admin.countDocuments();
    res.json({ exists: count > 0 });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// প্রথম সুপার অ্যাডমিন বানানো: শুধু তখনই চলবে যখন ডেটাবেজে কোনো অ্যাডমিনই নেই।
router.post('/admin/setup-super', async (req, res) => {
  try {
    const count = await Admin.countDocuments();
    if (count > 0) return res.status(403).json({ error: 'সুপার অ্যাডমিন আগেই বানানো হয়েছে' });
    const name = String(req.body.name || '').trim();
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    if (!name) return res.status(400).json({ error: 'নাম দিন' });
    if (!validPhone(phone)) return res.status(400).json({ error: 'সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)' });
    if (password.length < 4) return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে' });
    const admin = await Admin.create({ name, phone, role: 'super', passwordHash: await bcrypt.hash(password, 10) });
    const token = signToken({ kind: 'admin', id: admin._id });
    res.status(201).json({ token, admin: { _id: admin._id, name, phone, role: 'super' } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/admin/login', async (req, res) => {
  try {
    const phone = normPhone(req.body.phone);
    const password = String(req.body.password || '');
    const admin = await Admin.findOne({ phone });
    if (!admin) return res.status(400).json({ error: 'এই নম্বরে অ্যাডমিন অ্যাকাউন্ট নেই' });
    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) return res.status(400).json({ error: 'পাসওয়ার্ড ভুল হয়েছে' });
    const token = signToken({ kind: 'admin', id: admin._id });
    res.json({ token, admin: { _id: admin._id, name: admin.name, phone, role: admin.role } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/admin/change-password', requireAdmin(), async (req, res) => {
  try {
    const password = String(req.body.password || '');
    if (password.length < 4) return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে' });
    req.admin.passwordHash = await bcrypt.hash(password, 10);
    await req.admin.save();
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/admin/me', requireAdmin(), (req, res) => {
  const a = req.admin;
  res.json({ _id: a._id, name: a.name, phone: a.phone, role: a.role });
});

module.exports = router;
