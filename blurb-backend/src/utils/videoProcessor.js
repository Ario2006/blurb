const ffmpeg = require('fluent-ffmpeg');
const path = require('path');
const fs = require('fs').promises;

/**
 * Get video metadata using FFprobe
 */
const getVideoMetadata = (filepath) => {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filepath, (err, metadata) => {
      if (err) {
        reject(err);
        return;
      }

      const videoStream = metadata.streams.find((s) => s.codec_type === 'video');
      const audioStream = metadata.streams.find((s) => s.codec_type === 'audio');

      resolve({
        duration: metadata.format.duration || 0,
        size: metadata.format.size || 0,
        bitrate: metadata.format.bit_rate || 0,
        format: metadata.format.format_name || '',
        video: videoStream
          ? {
              codec: videoStream.codec_name,
              width: videoStream.width,
              height: videoStream.height,
              fps: eval(videoStream.r_frame_rate) || 0,
            }
          : null,
        audio: audioStream
          ? {
              codec: audioStream.codec_name,
              sampleRate: audioStream.sample_rate,
              channels: audioStream.channels,
            }
          : null,
      });
    });
  });
};

/**
 * Extract audio from video for transcription
 * Converts to 16kHz mono WAV (optimal for Whisper)
 */
const extractAudio = (videoPath, outputDir) => {
  return new Promise((resolve, reject) => {
    const filename = path.basename(videoPath, path.extname(videoPath));
    const audioPath = path.join(outputDir, `${filename}.wav`);

    ffmpeg(videoPath)
      .toFormat('wav')
      .audioFrequency(16000)
      .audioChannels(1)
      .on('end', () => {
        resolve(audioPath);
      })
      .on('error', (err) => {
        reject(err);
      })
      .save(audioPath);
  });
};

/**
 * Delete a file safely
 */
const deleteFile = async (filepath) => {
  try {
    await fs.unlink(filepath);
    return true;
  } catch (error) {
    console.error(`Failed to delete file: ${filepath}`, error);
    return false;
  }
};

/**
 * Check if file exists
 */
const fileExists = async (filepath) => {
  try {
    await fs.access(filepath);
    return true;
  } catch {
    return false;
  }
};

module.exports = {
  getVideoMetadata,
  extractAudio,
  deleteFile,
  fileExists,
};