const { nodewhisper } = require('nodejs-whisper');
const path = require('path');
const fs = require('fs');

class WhisperService {
  constructor() {
    this.modelName = 'base';
  }

  /**
   * Transcribe audio file using Whisper AI
   * @param {string} audioPath - Path to the audio file (16kHz mono WAV)
   * @param {Object} options - Transcription options
   * @returns {Promise<Array>} - Array of caption segments
   */
  async transcribe(audioPath, options = {}) {
    const {
      withTimestamps = true,
      language = 'auto',
    } = options;

    console.log(`[WhisperService] Starting transcription: ${audioPath}`);
    console.log(`[WhisperService] Using model: ${this.modelName}, language: ${language}`);

    try {
      // Verify audio file exists
      if (!fs.existsSync(audioPath)) {
        throw new Error(`Audio file not found: ${audioPath}`);
      }

      const result = await nodewhisper(audioPath, {
        modelName: this.modelName,
        autoDownloadModelName: this.modelName,
        removeWavFileAfterTranscription: false,
        withCuda: false,
        whisperOptions: {
          outputInText: false,
          outputInVtt: false,
          outputInSrt: true,
          outputInCsv: false,
          translateToEnglish: false,
          language: language === 'auto' ? undefined : language,
          wordTimestamps: withTimestamps,
          timestamps_length: 20,
          splitOnWord: true,
        },
      });

      console.log(`[WhisperService] Raw result:`, result);

      const segments = this.parseTranscriptionResult(result, audioPath);
      
      console.log(`[WhisperService] Transcription complete: ${segments.length} segments`);
      
      return segments;
    } catch (error) {
      console.error(`[WhisperService] Transcription failed:`, error);
      throw new Error(`Transcription failed: ${error.message}`);
    }
  }

  /**
   * Parse Whisper output into caption segments
   * @param {any} result - Raw Whisper result
   * @param {string} audioPath - Original audio path (to find SRT file)
   * @returns {Array} - Parsed caption segments
   */
  parseTranscriptionResult(result, audioPath) {
    // nodejs-whisper outputs an SRT file alongside the audio
    const srtPath = audioPath.replace(/\.[^/.]+$/, '.wav.srt');
    const srtPath2 = audioPath + '.srt';
    
    // Try multiple possible SRT paths
    const possiblePaths = [srtPath, srtPath2, audioPath.replace('.wav', '.srt')];
    
    for (const p of possiblePaths) {
      if (fs.existsSync(p)) {
        console.log(`[WhisperService] Found SRT file at: ${p}`);
        const segments = this.parseSrtFile(p);
        // Clean up SRT file after parsing
        try {
          fs.unlinkSync(p);
        } catch (e) {
          console.warn(`[WhisperService] Could not delete SRT file: ${e.message}`);
        }
        return segments;
      }
    }

    // Fallback: if result is already parsed segments
    if (Array.isArray(result)) {
      return result.map((segment, index) => ({
        orderIndex: index,
        startTime: segment.start || segment.startTime || 0,
        endTime: segment.end || segment.endTime || 0,
        text: segment.text || segment.speech || '',
      }));
    }

    // If result is a string, treat it as full transcription
    if (typeof result === 'string' && result.trim()) {
      return [{
        orderIndex: 0,
        startTime: 0,
        endTime: 0,
        text: result.trim(),
      }];
    }

    return [];
  }

  /**
   * Parse SRT file into caption segments
   * @param {string} srtPath - Path to SRT file
   * @returns {Array} - Parsed caption segments
   */
  parseSrtFile(srtPath) {
    const content = fs.readFileSync(srtPath, 'utf-8');
    const segments = [];
    
    // SRT format: index, timestamp, text, blank line
    const blocks = content.trim().split(/\n\n+/);
    
    blocks.forEach((block, index) => {
      const lines = block.split('\n');
      
      if (lines.length >= 2) {
        // Find the timestamp line (contains ' --> ')
        const timestampLine = lines.find(line => line.includes(' --> '));
        
        if (timestampLine) {
          const [startStr, endStr] = timestampLine.split(' --> ');
          const startTime = this.srtTimeToSeconds(startStr);
          const endTime = this.srtTimeToSeconds(endStr);
          
          // Text is everything after the timestamp line
          const timestampIndex = lines.indexOf(timestampLine);
          const text = lines.slice(timestampIndex + 1).join(' ').trim();
          
          if (text) {
            segments.push({
              orderIndex: index,
              startTime,
              endTime,
              text,
            });
          }
        }
      }
    });
    
    return segments;
  }

  /**
   * Convert SRT timestamp to seconds
   * @param {string} srtTime - Time in format "HH:MM:SS,mmm"
   * @returns {number} - Time in seconds
   */
  srtTimeToSeconds(srtTime) {
    const cleaned = srtTime.trim().replace(',', '.');
    const parts = cleaned.split(':');
    
    if (parts.length === 3) {
      const hours = parseFloat(parts[0]) || 0;
      const minutes = parseFloat(parts[1]) || 0;
      const seconds = parseFloat(parts[2]) || 0;
      return hours * 3600 + minutes * 60 + seconds;
    }
    
    return 0;
  }

  /**
   * Get available Whisper models
   * @returns {Array} - List of available models
   */
  getAvailableModels() {
    return [
      { name: 'tiny', size: '39MB', speed: 'fastest', accuracy: 'lowest' },
      { name: 'base', size: '142MB', speed: 'fast', accuracy: 'good' },
      { name: 'small', size: '466MB', speed: 'medium', accuracy: 'better' },
      { name: 'medium', size: '1.5GB', speed: 'slow', accuracy: 'high' },
      { name: 'large-v3', size: '3GB', speed: 'slowest', accuracy: 'highest' },
    ];
  }
}

module.exports = new WhisperService();
