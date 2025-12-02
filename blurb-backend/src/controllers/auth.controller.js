const authService = require('../services/auth.service');
const ApiResponse = require('../utils/apiResponse');

/**
 * POST /api/auth/signup
 * Register a new user
 */
const signup = async (req, res) => {
  try {
    const { email, password, name } = req.body;
    const result = await authService.signup({ email, password, name });

    return ApiResponse.created(res, result, 'User registered successfully');
  } catch (error) {
    console.error('Signup error:', error);

    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to register user');
  }
};

/**
 * POST /api/auth/login
 * Login user
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });

    return ApiResponse.success(res, result, 'Login successful');
  } catch (error) {
    console.error('Login error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to login');
  }
};

/**
 * POST /api/auth/logout
 * Logout user
 */
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const result = await authService.logout(refreshToken);

    return ApiResponse.success(res, result, 'Logged out successfully');
  } catch (error) {
    console.error('Logout error:', error);
    return ApiResponse.error(res, 'Failed to logout');
  }
};

/**
 * POST /api/auth/refresh
 * Refresh access token
 */
const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const result = await authService.refreshAccessToken(refreshToken);

    return ApiResponse.success(res, result, 'Token refreshed successfully');
  } catch (error) {
    console.error('Refresh token error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to refresh token');
  }
};

/**
 * GET /api/auth/me
 * Get current user profile
 */
const getMe = async (req, res) => {
  try {
    const user = await authService.getProfile(req.user.id);

    return ApiResponse.success(res, user, 'Profile retrieved successfully');
  } catch (error) {
    console.error('Get profile error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to get profile');
  }
};

/**
 * PUT /api/auth/me
 * Update current user profile
 */
const updateMe = async (req, res) => {
  try {
    const { name, email } = req.body;
    const user = await authService.updateProfile(req.user.id, { name, email });

    return ApiResponse.success(res, user, 'Profile updated successfully');
  } catch (error) {
    console.error('Update profile error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to update profile');
  }
};

module.exports = {
  signup,
  login,
  logout,
  refresh,
  getMe,
  updateMe,
};