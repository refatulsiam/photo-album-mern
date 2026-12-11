// Cloudinary — ছবি/ভিডিও স্টোরেজ (ঐচ্ছিক)।
// Vercel serverless-এ ফাইল স্থায়ীভাবে সেভ থাকে না, তাই আপলোড করা ফাইল
// Cloudinary-তে রাখা হয়। CLOUDINARY_* env না থাকলে আপলোড বন্ধ থাকবে
// (তখন শুধু ছবির লিংক/URL দিয়ে ছবি যোগ করা যাবে) — কোড ক্র্যাশ করবে না।
let cloudinary = null;
let configured = false;
try {
  const c = require('cloudinary').v2;
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    c.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    cloudinary = c;
    configured = true;
  }
} catch (e) {
  cloudinary = null;
}

function isConfigured() {
  return configured;
}

function uploadBuffer(buffer, filename, resourceType) {
  return new Promise((resolve, reject) => {
    if (!cloudinary) return reject(new Error('Cloudinary সেট করা হয়নি — .env-এ CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET বসান।'));
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'photo-album', resource_type: resourceType || 'auto', public_id: filename },
      (err, result) => (err ? reject(err) : resolve(result)),
    );
    stream.end(buffer);
  });
}

async function deleteFromCloudinary(publicId, resourceType) {
  if (!cloudinary || !publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType === 'video' ? 'video' : 'image' });
  } catch (e) { /* মুছতে না পারলেও DB থেকে মুছে যাবে */ }
}

function thumbUrlFor(secureUrl, resourceType) {
  // গ্রিডে ছোট থাম্বনেইল (w_600, q_auto, f_auto) — স্ক্রল স্মুথ রাখতে।
  // লাইটবক্সে আসল full-res URL-ই ব্যবহৃত হয় (url ফিল্ড)।
  if (!secureUrl || typeof secureUrl !== 'string') return secureUrl;
  if (secureUrl.includes('res.cloudinary.com/')) {
    if (resourceType === 'video') {
      return secureUrl.replace('/video/upload/', '/video/upload/w_600,q_auto,f_auto,so_1/').replace(/\.[a-z0-9]+$/i, '.jpg');
    }
    return secureUrl.replace('/upload/', '/upload/w_600,q_auto,f_auto/');
  }
  if (secureUrl.includes('lh3.googleusercontent.com/')) {
    return secureUrl.replace(/=w\d+/, '=w400');
  }
  return secureUrl;
}

module.exports = { isConfigured, uploadBuffer, deleteFromCloudinary, thumbUrlFor };
