const ApiResponse = require('../utils/apiResponse');

/**
 * Validate video ID parameter
 */
const validateVideoId = (req, res, next) => {
  const { id } = req.params;

  if (!id || id.length < 10) {
    return ApiResponse.badRequest(res, 'Invalid video ID');
  }

  next();
};

/**
 * Validate video update request
 */
const validateVideoUpdate = (req, res, next) => {
  const { title, status } = req.body;
  const errors = [];

  if (title !== undefined && typeof title !== 'string') {
    errors.push({ field: 'title', message: 'Title must be a string' });
  }

  if (title && title.length > 255) {
    errors.push({ field: 'title', message: 'Title must be less than 255 characters' });
  }

  const validStatuses = ['UPLOADED', 'PROCESSING', 'TRANSCRIBED', 'FAILED'];
  if (status && !validStatuses.includes(status)) {
    errors.push({ field: 'status', message: `Status must be one of: ${validStatuses.join(', ')}` });
  }

  if (errors.length > 0) {
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }

  next();
};

/**
 * Validate pagination query parameters
 */
const validatePagination = (req, res, next) => {
  const { page, limit } = req.query;

  if (page && (isNaN(page) || parseInt(page) < 1)) {
    return ApiResponse.badRequest(res, 'Page must be a positive number');
  }

  if (limit && (isNaN(limit) || parseInt(limit) < 1 || parseInt(limit) > 100)) {
    return ApiResponse.badRequest(res, 'Limit must be between 1 and 100');
  }

  next();
};

module.exports = {
  validateVideoId,
  validateVideoUpdate,
  validatePagination,
};