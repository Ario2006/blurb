const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs');

class AudioService {
  /**
   * Extract audio from video file as 16kHz mono WAV (required by Whisper)
   * @param {string} videoPath - Path to the video file
   * @param {string} outputDir - Directory to save the audio file
   * @returns {Promise<string>} - Path to the extracted audio file
   */
  async extractAudio(videoPath, outputDir) {
    const videoFileName = path.basename(videoPath, path.extname(videoPath));
    const audioFileName = `${videoFileName}_audio.wav`;
    const audioPath = path.join(outputDir, audioFileName);

    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    return new Promise((resolve, reject) => {
      ffmpeg(videoPath)
        .toFormat('wav')
        .audioFrequency(16000) // 16kHz required by Whisper
        .audioChannels(1) // Mono
        .audioCodec('pcm_s16le') // 16-bit PCM
        .on('start', (cmd) => {
          console.log(`[AudioService] Starting extraction: ${cmd}`);
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            console.log(`[AudioService] Progress: ${Math.round(progress.percent)}%`);
          }
        })
        .on('end', () => {
          console.log(`[AudioService] Audio extracted to: ${audioPath}`);
          resolve(audioPath);
        })
        .on('error', (err) => {
          console.error(`[AudioService] Extraction failed:`, err.message);
          reject(new Error(`Audio extraction failed: ${err.message}`));
        })
        .save(audioPath);
    });
  }

  /**
   * Get audio duration using FFprobe
   * @param {string} audioPath - Path to the audio file
   * @returns {Promise<number>} - Duration in seconds
   */
  async getAudioDuration(audioPath) {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(audioPath, (err, metadata) => {
        if (err) {
          reject(new Error(`Failed to get audio duration: ${err.message}`));
          return;
        }
        resolve(metadata.format.duration || 0);
      });
    });
  }

  /**
   * Delete temporary audio file
   * @param {string} audioPath - Path to the audio file
   */
  async cleanup(audioPath) {
    try {
      if (fs.existsSync(audioPath)) {
        fs.unlinkSync(audioPath);
        console.log(`[AudioService] Cleaned up: ${audioPath}`);
      }
    } catch (error) {
      console.error(`[AudioService] Cleanup failed:`, error.message);
    }
  }
}

module.exports = new AudioService();