const ApiResponse = require('../utils/apiResponse');

/**
 * Email validation regex
 */
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Password validation - minimum 8 characters, at least one letter and one number
 */
const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d@$!%*#?&]{8,}$/;

/**
 * Validate signup request
 */
const validateSignup = (req, res, next) => {
  const { email, password, name } = req.body;
  const errors = [];

  if (!email) {
    errors.push({ field: 'email', message: 'Email is required' });
  } else if (!emailRegex.test(email)) {
    errors.push({ field: 'email', message: 'Invalid email format' });
  }

  if (!password) {
    errors.push({ field: 'password', message: 'Password is required' });
  } else if (!passwordRegex.test(password)) {
    errors.push({
      field: 'password',
      message: 'Password must be at least 8 characters with at least one letter and one number',
    });
  }

  if (name && name.length > 100) {
    errors.push({ field: 'name', message: 'Name must be less than 100 characters' });
  }

  if (errors.length > 0) {
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }

  next();
};

/**
 * Validate login request
 */
const validateLogin = (req, res, next) => {
  const { email, password } = req.body;
  const errors = [];

  if (!email) {
    errors.push({ field: 'email', message: 'Email is required' });
  }

  if (!password) {
    errors.push({ field: 'password', message: 'Password is required' });
  }

  if (errors.length > 0) {
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }

  next();
};

/**
 * Validate refresh token request
 */
const validateRefreshToken = (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return ApiResponse.badRequest(res, 'Refresh token is required');
  }

  next();
};

module.exports = {
  validateSignup,
  validateLogin,
  validateRefreshToken,
};