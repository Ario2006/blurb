const prisma = require('../config/db');
const youtubeService = require('../services/youtube.service');
const geminiService = require('../services/gemini.service');
const { GeminiService } = require('../services/gemini.service');
const ApiResponse = require('../utils/apiResponse');
const {
  buildPaginationOptions,
  buildSortingOptions,
  createPaginationMeta,
} = require('../utils/pagination');

// Allowed sort fields for videos
const VIDEO_SORT_FIELDS = ['createdAt', 'title', 'updatedAt'];

class YouTubeController {
  /**
   * Add a YouTube video and fetch its transcript
   * POST /api/youtube
   */
  async addVideo(req, res) {
    try {
      const userId = req.user.id;
      const { url, language = 'en' } = req.body;

      if (!url) {
        return ApiResponse.badRequest(res, 'YouTube URL is required');
      }

      // Extract video ID and get info
      const videoId = youtubeService.extractVideoId(url);
      const videoInfo = await youtubeService.getVideoInfo(videoId);

      // Check if user already has this video
      const existingVideo = await prisma.video.findFirst({
        where: {
          userId,
          youtubeVideoId: videoId,
        },
      });

      if (existingVideo) {
        return ApiResponse.badRequest(res, 'You have already added this video');
      }

      // Create video record
      const video = await prisma.video.create({
        data: {
          title: videoInfo.title,
          status: 'PROCESSING',
          youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
          youtubeVideoId: videoId,
          thumbnailUrl: videoInfo.thumbnailHQ,
          language,
          userId,
        },
      });

      // Fetch transcript
      try {
        const transcriptResult = await youtubeService.getTranscript(videoId, language);

        // Save captions to database
        const captionsData = transcriptResult.captions.map((caption) => ({
          text: caption.text,
          startTime: caption.startTime,
          endTime: caption.endTime,
          orderIndex: caption.orderIndex,
          language,
          videoId: video.id,
        }));

        await prisma.caption.createMany({
          data: captionsData,
        });

        // Update video status
        await prisma.video.update({
          where: { id: video.id },
          data: { status: 'TRANSCRIBED' },
        });

        // Fetch complete video with captions
        const completeVideo = await prisma.video.findUnique({
          where: { id: video.id },
          include: {
            captions: { orderBy: { orderIndex: 'asc' } },
            _count: { select: { captions: true } },
          },
        });

        return ApiResponse.created(res, completeVideo, 'YouTube video added successfully');
      } catch (transcriptError) {
        // Update video status to failed
        await prisma.video.update({
          where: { id: video.id },
          data: { status: 'FAILED' },
        });

        console.error('[YouTubeController] Transcript fetch failed:', transcriptError);
        return ApiResponse.error(
          res,
          `Video added but transcript fetch failed: ${transcriptError.message}. The video might not have captions available.`,
          422
        );
      }
    } catch (error) {
      console.error('[YouTubeController] Add video error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }

  /**
   * Get all YouTube videos for user with pagination
   * GET /api/youtube
   */
  async getVideos(req, res) {
    try {
      const userId = req.user.id;
      const { search, status } = req.query;

      // Build where clause
      const where = {
        userId,
      };

      if (search) {
        where.title = { contains: search, mode: 'insensitive' };
      }

      if (status) {
        where.status = status;
      }

      // Get total count
      const total = await prisma.video.count({ where });

      // Build pagination and sorting
      const paginationOptions = buildPaginationOptions(req.query);
      const sortingOptions = buildSortingOptions(req.query, VIDEO_SORT_FIELDS);

      // Fetch videos
      const videos = await prisma.video.findMany({
        where,
        ...paginationOptions,
        ...sortingOptions,
        include: {
          _count: { select: { captions: true } },
        },
      });

      // Create pagination metadata
      const meta = createPaginationMeta(total, req.query);

      return ApiResponse.success(res, { videos, meta });
    } catch (error) {
      console.error('[YouTubeController] Get videos error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }

  /**
   * Get single video with captions
   * GET /api/youtube/:id
   */
  async getVideo(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const video = await prisma.video.findFirst({
        where: { id, userId },
        include: {
          captions: { orderBy: { orderIndex: 'asc' } },
          _count: { select: { captions: true } },
        },
      });

      if (!video) {
        return ApiResponse.notFound(res, 'Video not found');
      }

      return ApiResponse.success(res, video);
    } catch (error) {
      console.error('[YouTubeController] Get video error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }

  /**
   * Transform/translate captions using Gemini
   * POST /api/youtube/:id/transform
   */
  async transformCaptions(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { mode } = req.body;

      if (!mode) {
        return ApiResponse.badRequest(res, 'Transformation mode is required');
      }

      // Get video with captions
      const video = await prisma.video.findFirst({
        where: { id, userId },
        include: { captions: { orderBy: { orderIndex: 'asc' } } },
      });

      if (!video) {
        return ApiResponse.notFound(res, 'Video not found');
      }

      if (video.captions.length === 0) {
        return ApiResponse.badRequest(res, 'No captions to transform');
      }

      // Transform using Gemini
      const captionsForTransform = video.captions.map((c) => ({
        text: c.text,
        startTime: c.startTime,
        endTime: c.endTime,
      }));

      const transformedCaptions = await geminiService.transformCaptions(
        captionsForTransform,
        mode
      );

      // Update captions in database
      for (let i = 0; i < video.captions.length; i++) {
        if (transformedCaptions[i]) {
          await prisma.caption.update({
            where: { id: video.captions[i].id },
            data: {
              text: transformedCaptions[i].text,
              language: mode,
            },
          });
        }
      }

      // Update video language
      await prisma.video.update({
        where: { id },
        data: { language: mode },
      });

      // Fetch updated video
      const updatedVideo = await prisma.video.findUnique({
        where: { id },
        include: {
          captions: { orderBy: { orderIndex: 'asc' } },
          _count: { select: { captions: true } },
        },
      });

      const modeName = Object.values(GeminiService.MODES).find((m) => m.code === mode)?.name || mode;

      return ApiResponse.success(res, updatedVideo, `Captions transformed to ${modeName}`);
    } catch (error) {
      console.error('[YouTubeController] Transform error:', error);
      return ApiResponse.error(res, `Transformation failed: ${error.message}`, 500);
    }
  }

  /**
   * Get available transformation modes
   * GET /api/youtube/modes
   */
  async getModes(req, res) {
    try {
      const modes = GeminiService.getModes();
      return ApiResponse.success(res, modes);
    } catch (error) {
      console.error('[YouTubeController] Get modes error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }

  /**
   * Re-fetch transcript for a video
   * POST /api/youtube/:id/refetch
   */
  async refetchTranscript(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { language = 'en' } = req.body;

      const video = await prisma.video.findFirst({
        where: { id, userId },
      });

      if (!video) {
        return ApiResponse.notFound(res, 'Video not found');
      }

      if (!video.youtubeVideoId) {
        return ApiResponse.badRequest(res, 'Not a YouTube video');
      }

      // Delete existing captions
      await prisma.caption.deleteMany({
        where: { videoId: id },
      });

      // Fetch new transcript
      const transcriptResult = await youtubeService.getTranscript(
        video.youtubeVideoId,
        language
      );

      // Save new captions
      const captionsData = transcriptResult.captions.map((caption) => ({
        text: caption.text,
        startTime: caption.startTime,
        endTime: caption.endTime,
        orderIndex: caption.orderIndex,
        language,
        videoId: id,
      }));

      await prisma.caption.createMany({
        data: captionsData,
      });

      // Update video
      await prisma.video.update({
        where: { id },
        data: {
          status: 'TRANSCRIBED',
          language,
        },
      });

      // Fetch updated video
      const updatedVideo = await prisma.video.findUnique({
        where: { id },
        include: {
          captions: { orderBy: { orderIndex: 'asc' } },
          _count: { select: { captions: true } },
        },
      });

      return ApiResponse.success(res, updatedVideo, 'Transcript refetched successfully');
    } catch (error) {
      console.error('[YouTubeController] Refetch error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }

  /**
   * Delete a YouTube video
   * DELETE /api/youtube/:id
   */
  async deleteVideo(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const video = await prisma.video.findFirst({
        where: { id, userId },
      });

      if (!video) {
        return ApiResponse.notFound(res, 'Video not found');
      }

      // Delete video (cascades to captions)
      await prisma.video.delete({
        where: { id },
      });

      return ApiResponse.success(res, null, 'Video deleted successfully');
    } catch (error) {
      console.error('[YouTubeController] Delete error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }

  /**
   * Validate a YouTube URL
   * POST /api/youtube/validate
   */
  async validateUrl(req, res) {
    try {
      const { url } = req.body;

      if (!url) {
        return ApiResponse.badRequest(res, 'URL is required');
      }

      const result = await youtubeService.validateVideo(url);

      return ApiResponse.success(res, result);
    } catch (error) {
      console.error('[YouTubeController] Validate error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }

  /**
   * Generate summary of video using Gemini
   * GET /api/youtube/:id/summary
   */
  async getSummary(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const video = await prisma.video.findFirst({
        where: { id, userId },
        include: { captions: { orderBy: { orderIndex: 'asc' } } },
      });

      if (!video) {
        return ApiResponse.notFound(res, 'Video not found');
      }

      if (video.captions.length === 0) {
        return ApiResponse.badRequest(res, 'No captions available for summary');
      }

      const summary = await geminiService.generateSummary(video.captions);

      return ApiResponse.success(res, { summary });
    } catch (error) {
      console.error('[YouTubeController] Summary error:', error);
      return ApiResponse.error(res, error.message, 500);
    }
  }
}

module.exports = new YouTubeController();
