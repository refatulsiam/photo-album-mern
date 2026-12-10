// Vercel serverless entry point.
// All /api/* requests are routed here by vercel.json.
// The Express app lives in ../server/app.js and is shared with local dev.
//
// IMPORTANT: do NOT wrap the app in `serverless-http` here. That package
// only understands AWS Lambda / Azure event objects (its only providers
// are "aws" and "azure"). Vercel invokes this file with plain Node
// (req, res), so serverless-http treats the request as a Lambda event,
// waits for a body/event that never arrives, and never calls Express at
// all. That was the live bug: every /api/* request hung until Vercel's
// 300s FUNCTION_INVOCATION_TIMEOUT, with no app error in the logs.
// Vercel's native format is a (req, res) function, and an Express app
// already is one, so export it directly.
const app = require('../server/app');

module.exports = (req, res) => app(req, res);
