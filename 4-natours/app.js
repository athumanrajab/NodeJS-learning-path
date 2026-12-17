const express = require('express');
const morgan = require('morgan');

const AppError = require('./utils/appError');
const globalError = require('./controllers/errorController');
const tourRouter = require('./routes/tourRoutes');
const userRouter = require('./routes/userRoutes');

const app = express();

// ============================================================================
// APP SETTINGS
// ============================================================================

// Configure Express 5 to parse nested query parameters using bracket notation
// (e.g., ?duration[gte]=5 becomes { duration: { gte: '5' } })
app.set('query parser', 'extended');

// ============================================================================
// GLOBAL MIDDLEWARES (Executed in order for every incoming request)
// ============================================================================

// HTTP request logger: only active when running in 'development' mode
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Body parser: reads incoming JSON payloads and attaches them to req.body
app.use(express.json());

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
