require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { connectDB } = require('./utils/db');
const app = require('./app');

const PORT = process.env.PORT || 5000;

// লোকালে: DB না থাকলেও সার্ভার চালু হবে, যাতে /api/health চেক করা যায়।
// DB-রুট তখন 503 দেবে (পাবলিক গ্যালারি ছাড়া — ওটা নমুনা ছবি দেখাবে)।
connectDB()
  .then(() => console.log('MongoDB connected'))
  .catch((e) => console.error('MongoDB connection failed (সার্ভার তবুও চালু থাকবে):', e.message))
  .finally(() => {
    app.listen(PORT, () => console.log(`ফটো অ্যালবাম সার্ভার চলছে: http://localhost:${PORT}`));
  });
