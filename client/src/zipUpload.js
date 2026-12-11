// Zip আপলোডের সাহায্যকারী ফাংশন (শুধু ব্রাউজারে চলে)।
//
// কেন zip সার্ভারে পাঠানো হয় না:
// Vercel serverless ফাংশনে একবারের রিকোয়েস্ট ৪.৫ MB-র বেশি নেয় না —
// ২ GB zip তো দূরের কথা, ১০০ MB zip-ও সার্ভারে একবারে পাঠানো যাবে না।
// তাই zip ফোন/PC-তেই খোলা হয় (JSZip), তারপর প্রতিটা ছবি/ভিডিও আলাদা
// ছোট রিকোয়েস্টে আগের /photos/upload রুট দিয়ে আপলোড হয়। প্রতিটা ছবি
// সাধারণত ৪.৫ MB-র নিচে থাকে, তাই এভাবে আপলোড চলে। বড় zip হলে
// ১০০–২০০ MB করে ভাগ করে নিন (ফোনে ১০০ MB-র কম রাখুন)।
import JSZip from 'jszip';
import exifr from 'exifr';

export const ZIP_MEDIA_RE = /\.(jpe?g|png|webp|gif|mp4|mov|webm|mkv)$/i;
const META_RE = /\.json$|__MACOSX|\.DS_Store/i;
const UNWANTED_RE = /^(screenshot|fb_img|att\.|messenger|screen-?shot)/i;

export async function sha256Hex(blob) {
  const buf = await blob.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ফাইলের নাম থেকে তারিখ (IMG_20260806_171836, IMG-20260807-WA0000, Screenshot_2026-05-08-…)।
export function dateFromName(name) {
  let m = name.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = name.match(/(\d{4})(\d{2})(\d{2})[_-]/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  return null;
}

// তোলার তারিখ: EXIF (ছবির ভেতরে) → ফাইলের নাম → ফাইলের শেষ পরিবর্তনের তারিখ।
export async function fileDate(file) {
  try {
    if (file.type.startsWith('image/')) {
      const ex = await exifr.parse(file, { pick: ['DateTimeOriginal', 'CreateDate'] }).catch(() => null);
      const d = ex?.DateTimeOriginal || ex?.CreateDate;
      if (d instanceof Date && !isNaN(d)) return d;
    }
  } catch (e) { /* EXIF না থাকলে নিচের উপায় */ }
  return dateFromName(file.name) || (file.lastModified ? new Date(file.lastModified) : null);
}

export function isUnwantedName(name) {
  const base = name.split('/').pop();
  return UNWANTED_RE.test(base);
}

// অস্পষ্টতার আনুমানিক হিসাব: ছবি ছোট করে এঁকে Laplacian variance।
// ১০০-এর নিচে হলে "সম্ভাব্য অস্পষ্ট" — শুধু রিভিউয়ের জন্য চিহ্ন, অটো বাদ নয়।
// সিদ্ধান্ত সিয়ামের: তিনিই দেখে বাদ দেবেন কি রাখবেন।
export async function blurScore(file) {
  if (!file.type.startsWith('image/')) return null;
  let url = '';
  try {
    url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = 96;
    const w = Math.min(s, img.naturalWidth);
    const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    const data = ctx.getImageData(0, 0, w, h).data;
    const gray = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    let sum = 0, sumSq = 0, n = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const v = -4 * gray[y * w + x] + gray[(y - 1) * w + x] + gray[(y + 1) * w + x] + gray[y * w + x - 1] + gray[y * w + x + 1];
        sum += v; sumSq += v * v; n++;
      }
    }
    const mean = sum / n;
    return Math.max(0, sumSq / n - mean * mean);
  } catch (e) {
    if (url) URL.revokeObjectURL(url);
    return null;
  }
}

// zip খুলে প্রতিটা ছবি/ভিডিওর তথ্য বের করা (ফাইলটি ব্রাউজারেই থাকে)।
export async function extractZip(zipFile, onProgress) {
  const zip = await JSZip.loadAsync(zipFile);
  const names = Object.keys(zip.files).filter((n) => {
    const f = zip.files[n];
    return !f.dir && ZIP_MEDIA_RE.test(n) && !META_RE.test(n);
  });
  const items = [];
  for (let i = 0; i < names.length; i++) {
    const entry = zip.files[names[i]];
    const blob = await entry.async('blob');
    const fileName = entry.name.split('/').pop();
    const file = new File([blob], fileName, { type: blob.type, lastModified: entry.date ? entry.date.getTime() : Date.now() });
    const type = /\.(mp4|mov|webm|mkv)$/i.test(entry.name) ? 'video' : 'photo';
    const hash = await sha256Hex(blob);
    const takenAt = await fileDate(file);
    const blur = type === 'photo' ? await blurScore(file) : null;
    const unwanted = isUnwantedName(entry.name);
    items.push({
      name: entry.name, fileName, size: blob.size, type, blob,
      previewUrl: URL.createObjectURL(blob),
      hash, takenAt, blur, unwanted,
      duplicate: false,
      publish: !unwanted,
      caption: '',
      title: fileName.replace(/\.[^.]+$/, ''),
      done: false, error: '',
    });
    if (onProgress) onProgress(i + 1, names.length);
  }
  return items;
}
