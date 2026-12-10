const mongoose = require('mongoose');

// একটি ছবি বা ভিডিও।
// status:
//   visible — গ্যালারিতে দেখাবে (ডিফল্ট)
//   hidden  — গ্যালারিতে দেখাবে না, অ্যাডমিন দেখতে পারবে (অযাচিত / অস্পষ্ট ছবি লুকাতে)
//   flagged — রিভিউয়ের জন্য চিহ্নিত (অস্পষ্ট / অযাচিত — সিয়াম নিজে দেখে সিদ্ধান্ত নেবে)
// flagReason: 'blurry' (অস্পষ্ট) | 'unwanted' (অযাচিত) | 'duplicate' (ডুপ্লিকেট) | 'other'
// সাইট নিজে অস্পষ্ট ছবি নির্ভরযোগ্যভাবে শনাক্ত করতে পারে না — অস্পষ্ট/অযাচিত
// ছবি বাদ দেওয়ার কাজটা সিয়ামের ম্যানুয়াল রিভিউ। ডুপ্লিকেট শুধু fileHash / URL দিয়ে
// আপলোডের সময় স্বয়ংক্রিয়ভাবে ধরা হয়।
const PhotoSchema = new mongoose.Schema({
  title: { type: String, trim: true, default: '' },
  // ক্যাপশন: ছবির সাথে মিলিয়ে লেখা — মুহূর্ত / জায়গা / মানুষ / অনুভূতি।
  // অ্যাডমিন থেকে এডিট করা যায়। সিয়াম ছাড়া কেউ ছবির আসল প্রেক্ষাপট জানে না,
  // তাই ক্যাপশনগুলো সিয়ামের রিভিউ সাপেক্ষ — অনুমান করে নির্দিষ্ট নাম/স্থান/ঘটনা লেখা হয়নি।
  caption: { type: String, trim: true, default: '' },
  url: { type: String, required: true, trim: true },
  thumbUrl: { type: String, trim: true, default: '' },
  type: { type: String, enum: ['photo', 'video'], default: 'photo', required: true },
  takenAt: { type: Date, default: null },
  year: { type: Number, required: true, min: 2000, max: 2100 },
  fileHash: { type: String, trim: true, default: '', index: true },
  fileSize: { type: Number, default: 0 },
  cloudinaryId: { type: String, trim: true, default: '' },
  isSeed: { type: Boolean, default: false },
  status: { type: String, enum: ['visible', 'hidden', 'flagged'], default: 'visible', index: true },
  flagReason: { type: String, enum: ['', 'blurry', 'unwanted', 'duplicate', 'other'], default: '' },
  flagNote: { type: String, trim: true, default: '' },
}, { timestamps: true });

// ডুপ্লিকেট প্রতিরোধ: একই ফাইলের হ্যাশ দুইবার থাকবে না (হ্যাশ থাকলে)।
PhotoSchema.index({ fileHash: 1 }, { unique: true, sparse: true, name: 'uniq_fileHash' });
// একই URL দুইবার থাকবে না।
PhotoSchema.index({ url: 1 }, { unique: true, name: 'uniq_url' });
// গ্যালারি: সাল + তারিখ অনুযায়ী সাজানো।
PhotoSchema.index({ status: 1, year: 1, takenAt: 1 });

module.exports = mongoose.models.Photo || mongoose.model('Photo', PhotoSchema);
