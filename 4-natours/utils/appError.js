// ============================================================================
// CUSTOM OPERATIONAL ERROR CLASS (AppError)
// Extends JavaScript's built-in Error class to attach an HTTP statusCode,
// a status string ('fail' vs 'error'), and an operational flag so our global
// error handler can distinguish predictable user errors from programming bugs.
// ============================================================================
class AppError extends Error {
  constructor(message, statusCode) {
    // Call the parent Error constructor to set this.message
    super(message);

    // Store the HTTP status code (e.g., 400, 404, 500)
    this.statusCode = statusCode;

    // Set status to 'fail' for 4xx client errors, or 'error' for 5xx server errors
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

    // Flag this error as an expected operational error (safe to send to the client)
    this.isOperationalError = true;

    // Exclude the AppError constructor call from the stack trace so debugging points
    // directly to the exact line where new AppError(...) was thrown
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
