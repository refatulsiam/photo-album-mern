const mongoose = require('mongoose');

// Never buffer model operations while disconnected. With the Mongoose
// default (bufferCommands: true) a query waits indefinitely for a
// connection, which is exactly how a Vercel function hangs for 300s and
// returns 504 FUNCTION_INVOCATION_TIMEOUT instead of a fast error.
mongoose.set('bufferCommands', false);

// Hard ceiling for a single connect attempt. The MongoDB driver's own
// timeouts (serverSelectionTimeoutMS etc.) do not bound every way
// mongoose.connect() can stall (e.g. DNS / SRV lookup), so we race the
// attempt against this timer and fail fast instead of hanging.
const CONNECT_TIMEOUT_MS = 8000;

// Cached connection for Vercel serverless: re-use the same connection
// across warm invocations instead of opening a new one per request.
let cached = global.__mongooseCache;
if (!cached) {
  cached = global.__mongooseCache = { conn: null, promise: null };
}

function dbState() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}

async function connectDB() {
  // Already connected (e.g. an earlier attempt finished in the background
  // after a previous request timed out racing it).
  if (mongoose.connection.readyState === 1) {
    cached.conn = mongoose.connection;
    return cached.conn;
  }
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not set. Set it in .env (local) or Vercel Environment Variables.');
  }
  if (!cached.promise || mongoose.connection.readyState === 0) {
    // Fresh attempt. A previous promise is only ever cleared on failure
    // or timeout below, so a failed connect is never re-awaited forever.
    cached.promise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 10000,
      // Small pool: one serverless instance needs only a few sockets.
      // The old default (100) keeps far too many open per invocation.
      maxPoolSize: 3,
      bufferCommands: false,
      // Force IPv4: avoids IPv6 DNS stalls for Atlas SRV records in
      // serverless runtimes.
      family: 4,
    }).then((m) => m);
    // Swallow the rejection on this branch: callers await the raced
    // promise below and get the real error. Without this, a timed-out
    // attempt would surface as an unhandled rejection when it settles.
    cached.promise.catch(() => {});
  }
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error(`MongoDB connect timed out after ${CONNECT_TIMEOUT_MS}ms`)),
      CONNECT_TIMEOUT_MS,
    );
  });
  try {
    cached.conn = await Promise.race([cached.promise, timeout]);
    return cached.conn;
  } catch (e) {
    // Clear the failed / stuck attempt so the next request retries with a
    // fresh connection instead of awaiting the same rejected or
    // never-settling promise again.
    cached.promise = null;
    cached.conn = null;
    throw e;
  } finally {
    clearTimeout(timeoutId);
  }
}

module.exports = { connectDB, dbState, CONNECT_TIMEOUT_MS };
