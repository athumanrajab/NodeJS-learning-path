const AppError = require('../utils/appError');

// ----------------------------------------------------------------------------
// DATABASE ERROR TRANSFORMERS
// Convert raw Mongoose/MongoDB errors into clean, operational AppError instances
// ----------------------------------------------------------------------------

// Converts invalid MongoDB ObjectId errors (e.g., GET /tours/invalid-id) into a 400 Bad Request
const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

// Converts MongoDB duplicate key errors (code 11000, e.g., creating a tour with an existing name) into a 400 Bad Request
const handleDuplicateFieldsDB = (err) => {
  // err.keyValue holds an object with the conflicting field and value (e.g., { name: 'The Sea Explorer' })
  const value = err.keyValue.name;
  const message = `Duplicate field value: ${value}. Please use another value!`;
  return new AppError(message, 400);
};

// Converts Mongoose schema ValidationErrors into a single readable 400 Bad Request
const handleValidationErrorDB = (err) => {
  // Object.values() extracts an array of error objects from err.errors, and .map() grabs each message
  const errorArr = Object.values(err.errors).map((el) => el.message);

  // Join all individual field validation messages into one sentence
  const message = `Invalid input data: ${errorArr.join('. ')}`;
  return new AppError(message, 400);
};

// Handle invalid/tampered JWT signature errors (JsonWebTokenError)
const handleJWTError = () =>
  new AppError('Invalid token! Please log in again.', 401);

// Handle expired JWT errors (TokenExpiredError)
const handleJWTExpiredError = () =>
  new AppError('Your token has expired! Please log in again.', 401);

// ----------------------------------------------------------------------------
// ENVIRONMENT-SPECIFIC ERROR SENDERS
// ----------------------------------------------------------------------------

// Development: send full error details, raw error object, and stack trace for debugging
const sendErrorDev = (err, res) => {
  res.status(err.statusCode).json({
    status: err.status,
    message: err.message,
    err,
    stack: err.stack,
  });
};

// Production: send clean messages for trusted operational errors, hide internal bugs
const sendErrorProd = (err, res) => {
  // Operational, trusted error (e.g., invalid ID, route not found): safe to send message to client
  if (err.isOperationalError) {
    res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
    });
  } else {
    // Programming or unknown third-party error: log full details for developers, send generic response
    console.error('ERROR 💩!', err);

    res.status(500).json({
      status: 'error',
      message: 'Something went wrong!',
    });
  }
};

// ============================================================================
// GLOBAL ERROR HANDLING MIDDLEWARE
// Express automatically recognizes any middleware with 4 parameters (err, req, res, next)
// as an error handler. Whenever next(err) is called anywhere in the application,
// Express skips all remaining regular middlewares and jumps directly here.
// ============================================================================
const globalError = function (err, req, res, next) {
  // Default to HTTP 500 (Internal Server Error) and 'error' status if not already set
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(err, res);
  } else if (process.env.NODE_ENV === 'production') {
    // Shallow-copy enumerable properties from err (avoid mutating the original err parameter)
    let error = { ...err };

    // Explicitly copy 'name' and 'message' because they are non-enumerable on Error instances
    // and get skipped by the spread operator ({ ...err })
    error.name = err.name;
    error.message = err.message;

    // Transform known MongoDB/Mongoose errors into clean operational 400 Bad Request errors
    if (error.name === 'CastError') error = handleCastErrorDB(error); // Invalid MongoDB ObjectId format
    if (error.code === 11000) error = handleDuplicateFieldsDB(error); // Duplicate value on a unique field (e.g., tour name)
    if (error.name === 'ValidationError')
      error = handleValidationErrorDB(error); // Schema validation rule failed (e.g., invalid difficulty)

    // Transform JWT verification failures into clean operational 401 Unauthorized errors
    if (error.name === 'JsonWebTokenError') error = handleJWTError(); // Invalid signature or malformed token
    if (error.name === 'TokenExpiredError') error = handleJWTExpiredError(); // Token has passed its expiresIn timestamp

    sendErrorProd(error, res);
  }
};

module.exports = globalError;
