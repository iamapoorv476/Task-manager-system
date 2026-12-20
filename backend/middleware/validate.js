const { validationResult } = require('express-validator');

/**
 * Runs after a route's express-validator rules.
 * Converts any failures into the project's standard error shape:
 *   { success: false, message, errors: [{ field, message }] }
 */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  return res.status(400).json({ success: false, message: errors[0].message, errors });
}

module.exports = validate;
