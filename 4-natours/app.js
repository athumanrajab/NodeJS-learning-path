const express = require('express');
const mongoose = require('mongoose');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');
const helmet = require('helmet');

const AppError = require('./utils/appError');
const globalError = require('./controllers/errorController');
const tourRouter = require('./routes/tourRoutes');
const userRouter = require('./routes/userRoutes');
const reviewRouter = require('./routes/reviewRoute');

const app = express();

// ============================================================================
// APP SETTINGS
// ============================================================================

// ============================================================================
// TODO: NOSQL QUERY SANITIZATION (Built-in Mongoose Protection)
// Enables Mongoose's global sanitizeFilter option, which automatically wraps
// or strips malicious MongoDB query operators (like '$gt', '$ne', '$where')
// injected into filter objects (e.g., { email: { $gt: "" } }) before querying.
// Works natively in Express 5 without needing third-party middleware hacks.
// ============================================================================
mongoose.set('sanitizeFilter', true);

// Configure Express 5 to parse nested query parameters using bracket notation
// (e.g., ?duration[gte]=5 becomes { duration: { gte: '5' } })
app.set('query parser', 'extended');

// ============================================================================
// GLOBAL MIDDLEWARES (Executed in order for every incoming request)
// ============================================================================

// ============================================================================
// TODO: SECURITY HTTP HEADERS MIDDLEWARE (Helmet)
// Sets a collection of protective HTTP response headers (such as Content-Security-Policy,
// X-Content-Type-Options, X-Frame-Options, and Strict-Transport-Security) to shield
// the Express app against common web vulnerabilities like XSS and clickjacking.
// Best placed at the very TOP of app.js so headers are set on every response.
// ============================================================================

app.use(helmet());

// HTTP request logger: only active when running in 'development' mode
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ============================================================================
// TODO: RATE LIMITING MIDDLEWARE (Brute-Force & DoS Protection)
// Restricts how many requests a single IP address can send to our API within
// a given time window, helping prevent brute-force login attempts and DoS attacks.
// Tracks request counts in memory (automatically resets if the server restarts)
// and sends X-RateLimit-Limit / X-RateLimit-Remaining response headers.
// ============================================================================
const limiter = rateLimit({
  max: 100, // Maximum number of requests allowed per IP within the window
  windowMs: 60 * 60 * 1000, // Time window in milliseconds (60 min * 60 sec * 1000 ms = 1 hour)
  message: 'Too many requests from this IP, please try again in an hour!', // 429 error message sent when limit is exceeded
});

// Apply the rate limiter ONLY to routes starting with '/api' (leaves static public assets unrestricted)
app.use('/api', limiter);

// ============================================================================
// TODO: BODY PARSER MIDDLEWARE (With Payload Size Limit)
// Reads incoming JSON request payloads and parses them into req.body.
// Setting { limit: '10kb' } rejects any JSON body larger than 10 kilobytes,
// protecting the server against Denial-of-Service (DoS) memory exhaustion attacks.
// ============================================================================
app.use(express.json({ limit: '10kb' }));

// Static file server: serves assets from /public (e.g., http://127.0.0.1:3000/overview.html)
app.use(express.static(`${__dirname}/public`));

// Custom test middleware: logs incoming request headers (useful for inspecting JWT Authorization headers)
app.use((req, res, next) => {
  // console.log(req.headers);
  next();
});

// ============================================================================
// ROUTES (Resource Routers)
// ============================================================================

// Mount sub-routers onto their base resource URLs
app.use('/api/v1/tours', tourRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/reviews', reviewRouter);

// ============================================================================
// ERROR HANDLING MIDDLEWARE
// ============================================================================

// 1. Unhandled Routes Handler (404 Not Found)
// Placed AFTER all valid routers to catch any unmatched URL across all HTTP methods.
// Passing an error to next() skips all remaining normal middleware and jumps to globalError.
app.use((req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// 2. Global Error Handling Middleware
// Express identifies any 4-parameter function (err, req, res, next) as an error handler
// and invokes it whenever next(err) is called anywhere in the application.
app.use(globalError);

module.exports = app;
