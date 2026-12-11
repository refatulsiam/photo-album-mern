const express = require('express');
const crypto = require('crypto');
const multer = require('multer');
const Photo = require('../models/Photo');
const seedPhotos = require('../data/seedPhotos');
const { requireAdmin } = require('../utils/auth');
const cloud = require('../utils/cloudinary');
const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

function yearOf(d) {
  const dt = d ? new Date(d) : null;
  return dt && !isNaN(dt) ? dt.getFullYear() : new Date().getFullYear();
}
function publicPhoto(p) {
  return {
    _id: p._id, title: p.title, caption: p.caption, url: p.url,
    thumbUrl: p.thumbUrl || p.url, type: p.type,
    takenAt: p.takenAt, year: p.year, isSeed: !!p.isSeed, createdAt: p.createdAt,
  };
}
function adminPhoto(p) {
  return { ...publicPhoto(p), status: p.status, flagReason: p.flagReason, flagNote: p.flagNote, fileHash: p.fileHash, fileSize: p.fileSize };
}

// ---------- পাবলিক গ্যালারি ----------
// GET /api/photos?year=2025&q=...&page=1&limit=60
// শুধু status=visible ছবি। সাল অনুযায়ী ফিল্টার (কোনো অ্যালবাম ফিল্টার নেই)।
// তারিখ অনুযায়ী সাজানো (পুরনো → নতুন; লাইটবক্সে এভাবেই আগের/পরের চলে)।
router.get('/', async (req, res) => {
  try {
    const year = req.query.year ? Number(req.query.year) : null;
    const q = String(req.query.q || '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 60));
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      // DB নেই: নমুনা ছবি দেখাও (isSeed), যাতে সাইট ফাঁকা না থাকে।
      let list = seedPhotos.filter((p) => (!year || p.year === year) && (!q || (p.title + ' ' + p.caption).includes(q)));
      list = [...list].sort((a, b) => new Date(a.takenAt) - new Date(b.takenAt));
      const total = list.length;
      return res.json({ photos: list.slice((page - 1) * limit, page * limit), total, page, pages: Math.max(1, Math.ceil(total / limit)), seed: true, db: false });
    }
    const filter = { status: 'visible' };
    if (year) filter.year = year;
    if (q) filter.$or = [{ title: new RegExp(q, 'i') }, { caption: new RegExp(q, 'i') }];
    const total = await Photo.countDocuments(filter);
    const docs = await Photo.find(filter).sort({ takenAt: 1, createdAt: 1 }).skip((page - 1) * limit).limit(limit).lean();
    // DB খালি থাকলে (সিয়াম এখনো ছবি যোগ করেনি) নমুনা দেখাও — পরিষ্কারভাবে seed: true সহ।
    if (total === 0 && !year && !q) {
      return res.json({ photos: seedPhotos, total: seedPhotos.length, page: 1, pages: 1, seed: true, db: true });
    }
    res.json({ photos: docs.map(publicPhoto), total, page, pages: Math.max(1, Math.ceil(total / limit)), seed: false, db: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// সালের তালিকা (ফিল্টার চিপের জন্য) — DB থাকলে DB থেকে, না থাকলে নমুনা থেকে।
router.get('/years', async (req, res) => {
  try {
    const mongoose = require('mongoose');
    if (mongoose.connection.readyState !== 1) {
      return res.json({ years: [...new Set(seedPhotos.map((p) => p.year))].sort((a, b) => b - a), seed: true });
    }
    const years = await Photo.distinct('year', { status: 'visible' });
    res.json({ years: years.sort((a, b) => b - a), seed: years.length === 0 });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- অ্যাডমিন ----------
// সব ছবি (লুকানো/ফ্ল্যাগ করা সহ), স্ট্যাটাস অনুযায়ী ফিল্টার করা যায়।
router.get('/admin/all', requireAdmin(), async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.flagReason) filter.flagReason = req.query.flagReason;
    if (req.query.year) filter.year = Number(req.query.year);
    const docs = await Photo.find(filter).sort({ takenAt: 1 }).limit(500).lean();
    res.json({ photos: docs.map(adminPhoto), total: docs.length, cloudinary: cloud.isConfigured() });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// লিংক (URL) দিয়ে ছবি/ভিডিও যোগ করা — Google Photos শেয়ার লিংকের ছবি,
// Cloudinary লিংক বা যেকোনো সরাসরি ছবির লিংক। একই URL দুইবার যোগ হবে না (ডুপ্লিকেট)।
router.post('/', requireAdmin(), async (req, res) => {
  try {
    const { url, title, caption, takenAt, type } = req.body;
    const cleanUrl = String(url || '').trim();
    if (!cleanUrl.startsWith('http')) return res.status(400).json({ error: 'সঠিক ছবির লিংক দিন (http দিয়ে শুরু)' });
    const exists = await Photo.findOne({ url: cleanUrl });
    if (exists) return res.status(409).json({ error: 'ডুপ্লিকেট: এই লিংকের ছবিটি আগেই যোগ করা হয়েছে', duplicateOf: exists._id });
    const doc = await Photo.create({
      url: cleanUrl, thumbUrl: cloud.thumbUrlFor(cleanUrl, type === 'video' ? 'video' : 'photo'),
      title: String(title || '').trim(), caption: String(caption || '').trim(),
      type: type === 'video' ? 'video' : 'photo',
      takenAt: takenAt ? new Date(takenAt) : null, year: yearOf(takenAt),
    });
    res.status(201).json(adminPhoto(doc));
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'ডুপ্লিকেট: এই ছবিটি আগেই আছে' });
    res.status(500).json({ error: e.message });
  }
});

// ফাইল আপলোড (একবারে একটা; বাল্কের জন্য একাধিকবার পাঠান বা নিচের /bulk-url ব্যবহার করুন)।
// ডুপ্লিকেট ধরা: ফাইলের SHA-256 হ্যাশ + একই তারিখ ও সাইজ — মিললে 409, আপলোড হবে না।
// ফাইল Cloudinary-তে যায় (Vercel-এ ফাইল সেভ থাকে না)। Cloudinary না থাকলে পরিষ্কার বার্তা দেবে।
router.post('/upload', requireAdmin(), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'কোনো ফাইল পাওয়া যায়নি' });
    if (!cloud.isConfigured()) {
      return res.status(503).json({ error: 'Cloudinary সেট করা হয়নি — .env / Vercel-এ CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET বসান। আপাতত ছবির লিংক (URL) দিয়ে যোগ করুন।', code: 'CLOUDINARY_NOT_CONFIGURED' });
    }
    const hash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const dup = await Photo.findOne({ fileHash: hash });
    if (dup) return res.status(409).json({ error: 'ডুপ্লিকেট: এই ফাইলটি আগেই আপলোড করা হয়েছে', duplicateOf: dup._id });
    const takenAt = req.body.takenAt ? new Date(req.body.takenAt) : null;
    const sameTimeSize = takenAt ? await Photo.findOne({ takenAt, fileSize: req.file.size }) : null;
    if (sameTimeSize) return res.status(409).json({ error: 'ডুপ্লিকেট সন্দেহ: একই তারিখ ও একই সাইজের ছবি আগেই আছে', duplicateOf: sameTimeSize._id });
    const isVideo = req.file.mimetype.startsWith('video/');
    const result = await cloud.uploadBuffer(req.file.buffer, hash.slice(0, 12), isVideo ? 'video' : 'image');
    const doc = await Photo.create({
      url: result.secure_url, thumbUrl: cloud.thumbUrlFor(result.secure_url, isVideo ? 'video' : 'image'),
      title: String(req.body.title || '').trim(), caption: String(req.body.caption || '').trim(),
      type: isVideo ? 'video' : 'photo', takenAt, year: yearOf(takenAt),
      fileHash: hash, fileSize: req.file.size, cloudinaryId: result.public_id,
    });
    res.status(201).json(adminPhoto(doc));
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'ডুপ্লিকেট: এই ছবিটি আগেই আছে' });
    res.status(500).json({ error: e.message });
  }
});

// ডুপ্লিকেট আগেই যাচাই (zip আপলোডের আগে): হ্যাশগুলোর মধ্যে যেগুলো DB-তে আছে জানাবে,
// যাতে সেগুলো আপলোড না করে রিভিউয়েই বাদ দেওয়া যায়। একবারে ৫০০টি পর্যন্ত।
router.post('/check-hashes', requireAdmin(), async (req, res) => {
  try {
    const hashes = Array.isArray(req.body.hashes) ? req.body.hashes.map(String).filter(Boolean).slice(0, 500) : [];
    if (!hashes.length) return res.json({ existing: [] });
    const docs = await Photo.find({ fileHash: { $in: hashes } }, 'fileHash').lean();
    res.json({ existing: docs.map((d) => d.fileHash) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// একসাথে অনেক URL দিয়ে যোগ করা (বাল্ক) — প্রতিটার ডুপ্লিকেট চেক হয়, ডুপ্লিকেটগুলো বাদ দিয়ে বাকিগুলো যোগ হয়।
router.post('/bulk-url', requireAdmin(), async (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!items.length) return res.status(400).json({ error: 'কোনো ছবি দেওয়া হয়নি' });
    const added = [], duplicates = [], errors = [];
    for (const it of items.slice(0, 200)) {
      const cleanUrl = String(it.url || '').trim();
      if (!cleanUrl.startsWith('http')) { errors.push({ url: cleanUrl, error: 'সঠিক লিংক নয়' }); continue; }
      const exists = await Photo.findOne({ url: cleanUrl });
      if (exists) { duplicates.push({ url: cleanUrl, duplicateOf: exists._id }); continue; }
      try {
        const doc = await Photo.create({
          url: cleanUrl, thumbUrl: cloud.thumbUrlFor(cleanUrl, it.type === 'video' ? 'video' : 'photo'),
          title: String(it.title || '').trim(), caption: String(it.caption || '').trim(),
          type: it.type === 'video' ? 'video' : 'photo',
          takenAt: it.takenAt ? new Date(it.takenAt) : null, year: yearOf(it.takenAt),
        });
        added.push(adminPhoto(doc));
      } catch (e) { errors.push({ url: cleanUrl, error: e.message }); }
    }
    res.status(201).json({ added, duplicates, errors, addedCount: added.length, duplicateCount: duplicates.length });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// এডিট: ক্যাপশন / শিরোনাম / তারিখ বদলানো (ক্যাপশন ছবির সাথে মিলিয়ে লেখার দায়িত্ব সিয়ামের —
// অ্যাডমিন প্যানেল থেকে যেকোনো সময় ঠিক করা যায়), লুকানো/ফ্ল্যাগ/ফেরত আনা।
router.patch('/:id', requireAdmin(), async (req, res) => {
  try {
    const p = await Photo.findById(req.params.id);
    if (!p) return res.status(404).json({ error: 'ছবি পাওয়া যায়নি' });
    if (req.body.title !== undefined) p.title = String(req.body.title).trim();
    if (req.body.caption !== undefined) p.caption = String(req.body.caption).trim();
    if (req.body.takenAt !== undefined) { p.takenAt = req.body.takenAt ? new Date(req.body.takenAt) : null; p.year = yearOf(req.body.takenAt); }
    if (req.body.type !== undefined) p.type = req.body.type === 'video' ? 'video' : 'photo';
    // কিউরেশন: status = visible | hidden | flagged; flagReason = blurry | unwanted | duplicate | other
    // অস্পষ্ট/অযাচিত ছবি সাইট নিজে নির্ভরযোগ্যভাবে শনাক্ত করে না — এটা সিয়ামের ম্যানুয়াল রিভিউ।
    if (req.body.status !== undefined && ['visible', 'hidden', 'flagged'].includes(req.body.status)) p.status = req.body.status;
    if (req.body.flagReason !== undefined) p.flagReason = req.body.flagReason;
    if (req.body.flagNote !== undefined) p.flagNote = String(req.body.flagNote).trim();
    await p.save();
    res.json(adminPhoto(p));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// মুছে ফেলা (Cloudinary থেকেও মুছবে, যদি সেখানে থাকে)।
router.delete('/:id', requireAdmin(), async (req, res) => {
  try {
    const p = await Photo.findById(req.params.id);
    if (!p) return res.status(404).json({ error: 'ছবি পাওয়া যায়নি' });
    if (p.cloudinaryId) await cloud.deleteFromCloudinary(p.cloudinaryId, p.type);
    await p.deleteOne();
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
