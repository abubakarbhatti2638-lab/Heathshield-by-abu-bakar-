/**
 * Centralized error handling.
 *
 * - ApiError: a typed error controllers/services can throw with a status code.
 * - asyncHandler: wraps async route handlers so thrown/rejected errors are
 *   forwarded to Express's error pipeline instead of crashing the process
 *   or needing try/catch in every controller.
 * - notFoundHandler: 404 for unmatched /api/* routes.
 * - errorHandler: final error-formatting middleware (must be registered last).
 */

class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isApiError = true;
  }
}

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

const notFoundHandler = (req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.isApiError ? err.message : (statusCode === 500 ? 'Internal server error' : err.message);

  if (statusCode === 500) {
    // Log full error server-side, but never leak stack traces to clients
    console.error('[Unhandled Error]', err);
  }

  const body = { success: false, error: message };
  if (err.details) body.details = err.details;
  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    body.stack = err.stack;
  }

  res.status(statusCode).json(body);
};

module.exports = { ApiError, asyncHandler, notFoundHandler, errorHandler };
