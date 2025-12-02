const ApiResponse = require('../utils/apiResponse');

/**
 * Validate caption creation request
 */
const validateCaptionCreate = (req, res, next) => {
  const { text, startTime, endTime } = req.body;
  const errors = [];

  if (text === undefined || text === null) {
    errors.push({ field: 'text', message: 'Text is required' });
  }

  if (startTime === undefined || startTime === null) {
    errors.push({ field: 'startTime', message: 'Start time is required' });
  } else if (typeof startTime !== 'number' || startTime < 0) {
    errors.push({ field: 'startTime', message: 'Start time must be a non-negative number' });
  }

  if (endTime === undefined || endTime === null) {
    errors.push({ field: 'endTime', message: 'End time is required' });
  } else if (typeof endTime !== 'number' || endTime < 0) {
    errors.push({ field: 'endTime', message: 'End time must be a non-negative number' });
  }

  if (startTime !== undefined && endTime !== undefined && startTime >= endTime) {
    errors.push({ field: 'endTime', message: 'End time must be greater than start time' });
  }

  if (errors.length > 0) {
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }

  next();
};

/**
 * Validate caption update request
 */
const validateCaptionUpdate = (req, res, next) => {
  const { text, startTime, endTime, orderIndex, language } = req.body;
  const errors = [];

  if (text !== undefined && typeof text !== 'string') {
    errors.push({ field: 'text', message: 'Text must be a string' });
  }

  if (startTime !== undefined && (typeof startTime !== 'number' || startTime < 0)) {
    errors.push({ field: 'startTime', message: 'Start time must be a non-negative number' });
  }

  if (endTime !== undefined && (typeof endTime !== 'number' || endTime < 0)) {
    errors.push({ field: 'endTime', message: 'End time must be a non-negative number' });
  }

  if (startTime !== undefined && endTime !== undefined && startTime >= endTime) {
    errors.push({ field: 'endTime', message: 'End time must be greater than start time' });
  }

  if (orderIndex !== undefined && (typeof orderIndex !== 'number' || orderIndex < 0)) {
    errors.push({ field: 'orderIndex', message: 'Order index must be a non-negative number' });
  }

  if (language !== undefined && typeof language !== 'string') {
    errors.push({ field: 'language', message: 'Language must be a string' });
  }

  if (errors.length > 0) {
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }

  next();
};

/**
 * Validate bulk caption creation request
 */
const validateCaptionsBulkCreate = (req, res, next) => {
  const { captions } = req.body;

  if (!Array.isArray(captions) || captions.length === 0) {
    return ApiResponse.badRequest(res, 'Captions must be a non-empty array');
  }

  const errors = [];

  captions.forEach((caption, index) => {
    if (caption.text === undefined || caption.text === null) {
      errors.push({ field: `captions[${index}].text`, message: 'Text is required' });
    }

    if (caption.startTime === undefined || typeof caption.startTime !== 'number') {
      errors.push({ field: `captions[${index}].startTime`, message: 'Start time is required and must be a number' });
    }

    if (caption.endTime === undefined || typeof caption.endTime !== 'number') {
      errors.push({ field: `captions[${index}].endTime`, message: 'End time is required and must be a number' });
    }

    if (caption.startTime >= caption.endTime) {
      errors.push({ field: `captions[${index}].endTime`, message: 'End time must be greater than start time' });
    }
  });

  if (errors.length > 0) {
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }

  next();
};

/**
 * Validate bulk caption update request
 */
const validateCaptionsBulkUpdate = (req, res, next) => {
  const { updates } = req.body;

  if (!Array.isArray(updates) || updates.length === 0) {
    return ApiResponse.badRequest(res, 'Updates must be a non-empty array');
  }

  const errors = [];

  updates.forEach((update, index) => {
    if (!update.id) {
      errors.push({ field: `updates[${index}].id`, message: 'Caption ID is required' });
    }
  });

  if (errors.length > 0) {
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }

  next();
};

/**
 * Validate shift caption times request
 */
const validateShiftTimes = (req, res, next) => {
  const { offsetSeconds } = req.body;

  if (offsetSeconds === undefined || typeof offsetSeconds !== 'number') {
    return ApiResponse.badRequest(res, 'offsetSeconds is required and must be a number');
  }

  next();
};

/**
 * Validate caption ID parameter
 */
const validateCaptionId = (req, res, next) => {
  const { captionId } = req.params;

  if (!captionId || captionId.length < 10) {
    return ApiResponse.badRequest(res, 'Invalid caption ID');
  }

  next();
};

module.exports = {
  validateCaptionCreate,
  validateCaptionUpdate,
  validateCaptionsBulkCreate,
  validateCaptionsBulkUpdate,
  validateShiftTimes,
  validateCaptionId,
};