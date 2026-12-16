// ============================================================================
// ASYNC ERROR WRAPPER (catchAsyncError)
// Eliminates repetitive try-catch blocks in async Express route handlers.
// Wraps an async function and returns a new Express middleware function that
// automatically catches any rejected Promise and forwards the error to next(err),
// triggering the global error handling middleware.
// ============================================================================
module.exports = (func) => (req, res, next) => {
  // Execute the async controller; if its Promise rejects, pass the error to Express via next()
  func(req, res, next).catch((err) => next(err));
};
