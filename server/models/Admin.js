const mongoose = require('mongoose');

// অ্যাডমিন। role:
//   super    — মালিক/সুপার অ্যাডমিন: সবকিছু + অন্য অ্যাডমিন বানানো/সরানো
//   full     — সবকিছু (অর্ডার + পণ্য), কিন্তু অ্যাডমিন ম্যানেজ করতে পারবে না
//   orders   — শুধু অর্ডার দেখা ও স্ট্যাটাস বদলানো
//   products — শুধু পণ্য ও ক্যাটাগরি যোগ/এডিট/ডিলিট
const AdminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['super', 'full', 'orders', 'products'], default: 'orders', required: true },
}, { timestamps: true });
module.exports = mongoose.models.Admin || mongoose.model('Admin', AdminSchema);
