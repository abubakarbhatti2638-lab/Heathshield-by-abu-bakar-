/**
 * Request validation rules using express-validator.
 * Keeps validation declarative and out of controllers.
 */

const { query, body, validationResult } = require('express-validator');
const { ApiError } = require('./errorHandler');

// Runs after a validator chain; turns validation failures into a 400 ApiError
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return next(new ApiError(400, 'Invalid request parameters', errors.array().map(e => ({
      field: e.path,
      message: e.msg
    }))));
  }
  next();
};

const latLonValidation = [
  query('lat')
    .exists({ checkFalsy: true }).withMessage('lat is required')
    .bail()
    .isFloat({ min: -90, max: 90 }).withMessage('lat must be a number between -90 and 90'),
  query('lon')
    .exists({ checkFalsy: true }).withMessage('lon is required')
    .bail()
    .isFloat({ min: -180, max: 180 }).withMessage('lon must be a number between -180 and 180'),
  validate
];

const locationSearchValidation = [
  query('q')
    .exists({ checkFalsy: true }).withMessage('q (search query) is required')
    .bail()
    .isLength({ min: 1, max: 100 }).withMessage('q must be between 1 and 100 characters')
    .trim()
    .escape(),
  validate
];

const chatValidation = [
  body('query')
    .exists({ checkFalsy: true }).withMessage('query is required')
    .bail()
    .isString().withMessage('query must be a string')
    .isLength({ min: 1, max: 500 }).withMessage('query must be between 1 and 500 characters'),
  body('context')
    .optional()
    .isObject().withMessage('context must be an object'),
  validate
];

const heatmapValidation = [
  query('lat')
    .exists({ checkFalsy: true }).withMessage('lat is required')
    .bail()
    .isFloat({ min: -90, max: 90 }).withMessage('lat must be a number between -90 and 90'),
  query('lon')
    .exists({ checkFalsy: true }).withMessage('lon is required')
    .bail()
    .isFloat({ min: -180, max: 180 }).withMessage('lon must be a number between -180 and 180'),
  query('radiusKm')
    .optional()
    .isFloat({ min: 1, max: 50 }).withMessage('radiusKm must be between 1 and 50'),
  query('gridSize')
    .optional()
    .isInt({ min: 2, max: 6 }).withMessage('gridSize must be an integer between 2 and 6 (kept small to limit upstream API calls)'),
  validate
];

module.exports = {
  latLonValidation,
  locationSearchValidation,
  chatValidation,
  heatmapValidation
};
