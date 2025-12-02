const transcriptionService = require('../services/transcription.service');
const ApiResponse = require('../utils/apiResponse');

class TranscriptionController {
  /**
   * Start transcription for a video
   * POST /api/videos/:id/transcribe
   * Body: { language: "en" | "es" | "auto" | ... }
   */
  async transcribe(req, res) {
    try {
      const { id: videoId } = req.params;
      const userId = req.user.id;
      const { language = 'auto' } = req.body;

      const result = await transcriptionService.transcribeVideo(videoId, userId, {
        language,
      });

      return ApiResponse.success(
        res,
        result,
        'Transcription completed successfully',
        201
      );
    } catch (error) {
      console.error('[TranscriptionController] Transcription error:', error);
      
      if (error.message === 'Video not found') {
        return ApiResponse.notFound(res, 'Video not found');
      }
      
      return ApiResponse.error(
        res,
        `Transcription failed: ${error.message}`,
        500
      );
    }
  }

  /**
   * Get transcription status
   * GET /api/videos/:id/transcribe/status
   */
  async getStatus(req, res) {
    try {
      const { id: videoId } = req.params;
      const userId = req.user.id;

      const status = await transcriptionService.getTranscriptionStatus(videoId, userId);

      return ApiResponse.success(res, status, 'Status retrieved successfully');
    } catch (error) {
      console.error('[TranscriptionController] Status error:', error);
      
      if (error.message === 'Video not found') {
        return ApiResponse.notFound(res, 'Video not found');
      }
      
      return ApiResponse.error(res, error.message, 500);
    }
  }
}

module.exports = new TranscriptionController();