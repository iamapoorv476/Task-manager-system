/* 404 for any route that did not match. */
function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Central error handler. Turns Mongoose/JWT errors into clean JSON so the
 * frontend only ever has to read `message` (and `errors` for form fields).
 */
function errorHandler(err, req, res, _next) {
  let status = err.statusCode || 500;
  let message = err.message || 'Server error';
  let errors;

  // Mongoose validation
  if (err.name === 'ValidationError') {
    status = 400;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = errors[0].message;
  }

  // Duplicate key (e.g. email already registered)
  if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || { field: 'value' })[0];
    message = `That ${field} is already registered`;
    errors = [{ field, message }];
  }

  // Bad ObjectId in a :id param
  if (err.name === 'CastError') {
    status = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  if (process.env.NODE_ENV !== 'production' && status === 500) {
    console.error('[error]', err);
  }

  res.status(status).json({ success: false, message, ...(errors && { errors }) });
}

/** Wrap an async controller so rejected promises reach errorHandler. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { notFound, errorHandler, asyncHandler };
