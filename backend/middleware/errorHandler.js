export class AppError extends Error {
  constructor(message, statusCode = 400, errors = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  // Malformed JSON request body
  if (
    err?.type === "entity.parse.failed" ||
    (err instanceof SyntaxError && err?.status === 400)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON payload",
    });
  }

  // Postgres unique_violation (23505) or legacy Mongo 11000
  if (err?.code === "23505" || err?.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "Resource conflict: duplicate entry",
    });
  }

  // Postgres invalid_text_representation (22P02) / foreign_key_violation (23503) / check_violation (23514)
  if (err?.code === "22P02") {
    return res.status(400).json({
      success: false,
      message: "Invalid identifier format",
    });
  }

  if (err?.code === "23503" || err?.code === "23514") {
    return res.status(400).json({
      success: false,
      message: "Database constraint validation failed",
    });
  }

  console.error("Unhandled error:", err);
  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}
