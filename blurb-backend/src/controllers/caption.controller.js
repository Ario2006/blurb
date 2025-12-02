const captionService = require('../services/caption.service');
const ApiResponse = require('../utils/apiResponse');

/**
 * GET /api/videos/:videoId/captions
 * Get all captions for a video
 * 
 * Query params:
 * - page, limit: Pagination
 * - sortBy: orderIndex, startTime, endTime, createdAt
 * - sortOrder: asc, desc
 * - language: Filter by language code
 * - search: Search in caption text
 * - startTimeFrom, startTimeTo: Filter by time range
 */
const getCaptions = async (req, res) => {
  try {
    const { captions, meta } = await captionService.getCaptions(
      req.params.videoId,
      req.user.id,
      req.query
    );

    return ApiResponse.paginated(res, captions, meta, 'Captions retrieved successfully');
  } catch (error) {
    console.error('Get captions error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to retrieve captions');
  }
};

/**
 * GET /api/captions/:captionId
 * Get a single caption
 */
const getCaption = async (req, res) => {
  try {
    const caption = await captionService.getCaptionById(req.params.captionId, req.user.id);

    return ApiResponse.success(res, caption, 'Caption retrieved successfully');
  } catch (error) {
    console.error('Get caption error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to retrieve caption');
  }
};

/**
 * POST /api/videos/:videoId/captions
 * Create a new caption
 */
const createCaption = async (req, res) => {
  try {
    const { text, startTime, endTime, orderIndex, language } = req.body;
    const caption = await captionService.createCaption(req.params.videoId, req.user.id, {
      text,
      startTime,
      endTime,
      orderIndex,
      language,
    });

    return ApiResponse.created(res, caption, 'Caption created successfully');
  } catch (error) {
    console.error('Create caption error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to create caption');
  }
};

/**
 * POST /api/videos/:videoId/captions/bulk
 * Create multiple captions at once
 */
const createCaptionsBulk = async (req, res) => {
  try {
    const { captions } = req.body;
    const result = await captionService.createCaptionsBulk(
      req.params.videoId,
      req.user.id,
      captions
    );

    return ApiResponse.created(res, result, `${result.count} captions created successfully`);
  } catch (error) {
    console.error('Bulk create captions error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to create captions');
  }
};

/**
 * PUT /api/captions/:captionId
 * Update a caption
 */
const updateCaption = async (req, res) => {
  try {
    const { text, startTime, endTime, orderIndex, language } = req.body;
    const caption = await captionService.updateCaption(req.params.captionId, req.user.id, {
      text,
      startTime,
      endTime,
      orderIndex,
      language,
    });

    return ApiResponse.success(res, caption, 'Caption updated successfully');
  } catch (error) {
    console.error('Update caption error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to update caption');
  }
};

/**
 * PUT /api/videos/:videoId/captions/bulk
 * Bulk update captions (for reordering)
 */
const updateCaptionsBulk = async (req, res) => {
  try {
    const { updates } = req.body;
    const result = await captionService.updateCaptionsBulk(
      req.params.videoId,
      req.user.id,
      updates
    );

    return ApiResponse.success(res, result, `${result.count} captions updated successfully`);
  } catch (error) {
    console.error('Bulk update captions error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to update captions');
  }
};

/**
 * DELETE /api/captions/:captionId
 * Delete a caption
 */
const deleteCaption = async (req, res) => {
  try {
    const result = await captionService.deleteCaption(req.params.captionId, req.user.id);

    return ApiResponse.success(res, result, 'Caption deleted successfully');
  } catch (error) {
    console.error('Delete caption error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to delete caption');
  }
};

/**
 * DELETE /api/videos/:videoId/captions
 * Delete all captions for a video
 */
const deleteAllCaptions = async (req, res) => {
  try {
    const result = await captionService.deleteAllCaptions(req.params.videoId, req.user.id);

    return ApiResponse.success(res, result, 'All captions deleted successfully');
  } catch (error) {
    console.error('Delete all captions error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to delete captions');
  }
};

/**
 * POST /api/videos/:videoId/captions/shift
 * Shift all caption times by an offset
 */
const shiftCaptionTimes = async (req, res) => {
  try {
    const { offsetSeconds } = req.body;
    const result = await captionService.shiftCaptionTimes(
      req.params.videoId,
      req.user.id,
      offsetSeconds
    );

    return ApiResponse.success(res, result, 'Caption times shifted successfully');
  } catch (error) {
    console.error('Shift caption times error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to shift caption times');
  }
};

/**
 * GET /api/videos/:videoId/captions/stats
 * Get caption statistics for a video
 */
const getCaptionStats = async (req, res) => {
  try {
    const stats = await captionService.getCaptionStats(req.params.videoId, req.user.id);

    return ApiResponse.success(res, stats, 'Caption stats retrieved successfully');
  } catch (error) {
    console.error('Get caption stats error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to retrieve caption stats');
  }
};

module.exports = {
  getCaptions,
  getCaption,
  createCaption,
  createCaptionsBulk,
  updateCaption,
  updateCaptionsBulk,
  deleteCaption,
  deleteAllCaptions,
  shiftCaptionTimes,
  getCaptionStats,
};