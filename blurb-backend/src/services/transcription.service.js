const audioService = require('./audio.service');
const whisperService = require('./whisper.service');
const prisma = require('../config/database');
const path = require('path');

class TranscriptionService {
  /**
   * Full transcription pipeline: extract audio → transcribe → save captions
   * @param {string} videoId - Video ID in database
   * @param {string} userId - User ID for authorization
   * @returns {Promise<Object>} - Transcription result with captions
   */
  async transcribeVideo(videoId, userId) {
    let audioPath = null;
    
    try {
      // 1. Get video from database
      const video = await prisma.video.findFirst({
        where: { id: videoId, userId },
      });

      if (!video) {
        throw new Error('Video not found');
      }

      if (!video.storagePath) {
        throw new Error('Video file path not found');
      }

      // 2. Update video status to processing
      await prisma.video.update({
        where: { id: videoId },
        data: { status: 'PROCESSING' },
      });

      console.log(`[TranscriptionService] Starting transcription for video: ${videoId}`);

      // 3. Extract audio from video
      const uploadDir = path.dirname(video.storagePath);
      audioPath = await audioService.extractAudio(video.storagePath, uploadDir);

      // 4. Transcribe audio with Whisper
      const segments = await whisperService.transcribe(audioPath, {
        withTimestamps: true,
      });

      if (!segments || segments.length === 0) {
        throw new Error('No transcription segments generated');
      }

      // 5. Delete existing captions for this video (if re-transcribing)
      await prisma.caption.deleteMany({
        where: { videoId },
      });

      // 6. Save captions to database
      const captions = await prisma.caption.createMany({
        data: segments.map((segment, index) => ({
          videoId,
          orderIndex: index,
          startTime: segment.startTime,
          endTime: segment.endTime,
          text: segment.text,
        })),
      });

      // 7. Update video status to completed
      await prisma.video.update({
        where: { id: videoId },
        data: { status: 'COMPLETED' },
      });

      // 8. Fetch created captions
      const createdCaptions = await prisma.caption.findMany({
        where: { videoId },
        orderBy: { orderIndex: 'asc' },
      });

      console.log(`[TranscriptionService] Transcription complete: ${createdCaptions.length} captions`);

      return {
        videoId,
        status: 'COMPLETED',
        captionCount: createdCaptions.length,
        captions: createdCaptions,
      };
    } catch (error) {
      console.error(`[TranscriptionService] Transcription failed:`, error);

      // Update video status to failed
      await prisma.video.update({
        where: { id: videoId },
        data: { status: 'FAILED' },
      }).catch(() => {}); // Ignore if video doesn't exist

      throw error;
    } finally {
      // Cleanup temporary audio file
      if (audioPath) {
        await audioService.cleanup(audioPath);
      }
    }
  }

  /**
   * Get transcription status for a video
   * @param {string} videoId - Video ID
   * @param {string} userId - User ID
   * @returns {Promise<Object>} - Status object
   */
  async getTranscriptionStatus(videoId, userId) {
    const video = await prisma.video.findFirst({
      where: { id: videoId, userId },
      select: {
        id: true,
        status: true,
        _count: {
          select: { captions: true },
        },
      },
    });

    if (!video) {
      throw new Error('Video not found');
    }

    return {
      videoId: video.id,
      status: video.status,
      captionCount: video._count.captions,
    };
  }
}

module.exports = new TranscriptionService();