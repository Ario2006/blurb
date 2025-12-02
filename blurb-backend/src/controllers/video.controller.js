const videoService = require('../services/video.service');
const ApiResponse = require('../utils/apiResponse');

/**
 * POST /api/videos
 * Upload a new video
 */
const uploadVideo = async (req, res) => {
  try {
    if (!req.file) {
      return ApiResponse.badRequest(res, 'No video file uploaded');
    }

    const { title } = req.body;
    const video = await videoService.createVideo(req.user.id, req.file, title);

    return ApiResponse.created(res, video, 'Video uploaded successfully');
  } catch (error) {
    console.error('Upload video error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to upload video');
  }
};

/**
 * GET /api/videos
 * Get all videos for the authenticated user
 * Supports: pagination, sorting, filtering
 * 
 * Query params:
 * - page: Page number (default: 1)
 * - limit: Items per page (default: 10)
 * - cursor: Cursor for cursor-based pagination
 * - sortBy: Field to sort by (createdAt, title, duration, size)
 * - sortOrder: asc or desc (default: desc)
 * - title: Filter by title (contains)
 * - status: Filter by status (UPLOADED, PROCESSING, TRANSCRIBED, FAILED)
 * - createdAtFrom: Filter by start date
 * - createdAtTo: Filter by end date
 */
const getVideos = async (req, res) => {
  try {
    const { videos, meta } = await videoService.getVideos(req.user.id, req.query);

    return ApiResponse.paginated(res, videos, meta, 'Videos retrieved successfully');
  } catch (error) {
    console.error('Get videos error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to retrieve videos');
  }
};

/**
 * GET /api/videos/:id
 * Get a single video by ID
 */
const getVideo = async (req, res) => {
  try {
    const video = await videoService.getVideoById(req.params.id, req.user.id);

    return ApiResponse.success(res, video, 'Video retrieved successfully');
  } catch (error) {
    console.error('Get video error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to retrieve video');
  }
};

/**
 * PUT /api/videos/:id
 * Update video details
 */
const updateVideo = async (req, res) => {
  try {
    const { title, status } = req.body;
    const video = await videoService.updateVideo(req.params.id, req.user.id, { title, status });

    return ApiResponse.success(res, video, 'Video updated successfully');
  } catch (error) {
    console.error('Update video error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to update video');
  }
};

/**
 * DELETE /api/videos/:id
 * Delete a video
 */
const deleteVideo = async (req, res) => {
  try {
    const result = await videoService.deleteVideo(req.params.id, req.user.id);

    return ApiResponse.success(res, result, 'Video deleted successfully');
  } catch (error) {
    console.error('Delete video error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, 'Failed to delete video');
  }
};

/**
 * GET /api/videos/storage
 * Get user's storage usage
 */
const getStorageUsage = async (req, res) => {
  try {
    const usage = await videoService.getStorageUsage(req.user.id);

    return ApiResponse.success(res, usage, 'Storage usage retrieved successfully');
  } catch (error) {
    console.error('Get storage usage error:', error);
    return ApiResponse.error(res, 'Failed to retrieve storage usage');
  }
};

/**
 * GET /api/videos/:id/export
 * Export video with burned-in captions (returns downloadable file)
 */
const exportVideo = async (req, res) => {
  try {
    const filePath = await videoService.exportWithBurnedCaptions(req.params.id, req.user.id);
    return res.download(filePath);
  } catch (error) {
    console.error('Export video error:', error);
    if (error.status) {
      return ApiResponse.error(res, error.message, error.status);
    }
    return ApiResponse.error(res, `Failed to export video: ${error.message || error}`);
  }
};

module.exports = {
  uploadVideo,
  getVideos,
  getVideo,
  updateVideo,
  deleteVideo,
  getStorageUsage,
  exportVideo,
};