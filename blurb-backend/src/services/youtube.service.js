const { YoutubeTranscript } = require('youtube-transcript');
const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * YouTube Service
 * Handles fetching video info and transcripts from YouTube
 */
class YouTubeService {
  constructor() {
    this.genAI = null;
    this.model = null;
  }

  /**
   * Initialize Gemini for transcript generation fallback
   */
  initializeGemini() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    if (!this.genAI) {
      this.genAI = new GoogleGenerativeAI(apiKey);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    }

    return this.model;
  }

  /**
   * Extract video ID from various YouTube URL formats
   */
  extractVideoId(url) {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([^&\n?#]+)/,
      /^([a-zA-Z0-9_-]{11})$/ // Direct video ID
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }

    throw new Error('Invalid YouTube URL or video ID');
  }

  /**
   * Get video metadata from YouTube (using oEmbed API - no API key needed)
   */
  async getVideoInfo(videoId) {
    try {
      const response = await fetch(
        `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch video info');
      }

      const data = await response.json();
      
      return {
        title: data.title,
        author: data.author_name,
        authorUrl: data.author_url,
        thumbnailUrl: data.thumbnail_url,
        // Higher quality thumbnail
        thumbnailHQ: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        thumbnailMax: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
      };
    } catch (error) {
      console.error('[YouTubeService] Failed to get video info:', error);
      // Return basic info even if oEmbed fails
      return {
        title: 'YouTube Video',
        thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        thumbnailHQ: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        thumbnailMax: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
      };
    }
  }

  /**
   * Fetch transcript from YouTube, with Gemini fallback
   * @param {string} videoId - YouTube video ID
   * @param {string} language - Preferred language code (e.g., 'en', 'hi', 'es')
   */
  async getTranscript(videoId, language = 'en') {
    // First, try YouTube's native transcript
    try {
      let transcript;
      
      try {
        transcript = await YoutubeTranscript.fetchTranscript(videoId, {
          lang: language
        });
      } catch (langError) {
        console.log(`[YouTubeService] Transcript not available in ${language}, trying default...`);
        // Fall back to any available transcript
        transcript = await YoutubeTranscript.fetchTranscript(videoId);
      }

      if (transcript && transcript.length > 0) {
        // Format transcript into caption segments
        const captions = transcript.map((item, index) => ({
          text: item.text.replace(/\n/g, ' ').trim(),
          startTime: item.offset / 1000, // Convert ms to seconds
          endTime: (item.offset + item.duration) / 1000,
          orderIndex: index,
        }));

        return {
          captions,
          originalLanguage: language,
          captionCount: captions.length,
          source: 'youtube'
        };
      }
    } catch (youtubeError) {
      console.log(`[YouTubeService] YouTube transcript unavailable, trying Gemini fallback...`);
    }

    // Fallback: Use Gemini to generate transcript from video
    return await this.getTranscriptWithGemini(videoId, language);
  }

  /**
   * Generate transcript using Gemini AI
   * @param {string} videoId - YouTube video ID
   * @param {string} language - Preferred language code
   */
  async getTranscriptWithGemini(videoId, language = 'en') {
    try {
      const model = this.initializeGemini();
      const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;

      console.log(`[YouTubeService] Generating transcript with Gemini for: ${youtubeUrl}`);

      const prompt = `You are a professional transcriptionist. Watch this YouTube video and create a detailed transcript.

VIDEO URL: ${youtubeUrl}

INSTRUCTIONS:
1. Create a transcript with timestamps
2. Break the content into segments of approximately 5-10 seconds each
3. Format EXACTLY as JSON array (no markdown, no explanation)
4. Each segment should have: text, startTime (in seconds), endTime (in seconds)
5. Be accurate with the spoken content
6. Include all dialogue and important audio content
${language !== 'en' ? `7. Provide the transcript in ${language} language` : ''}

OUTPUT FORMAT (JSON array only, no other text):
[
  {"text": "First segment of speech...", "startTime": 0, "endTime": 5},
  {"text": "Second segment...", "startTime": 5, "endTime": 12},
  ...
]

Generate the transcript now:`;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      let outputText = response.text().trim();

      // Clean up the response - remove markdown code blocks if present
      outputText = outputText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

      // Parse the JSON
      let segments;
      try {
        segments = JSON.parse(outputText);
      } catch (parseError) {
        console.error('[YouTubeService] Failed to parse Gemini response:', outputText);
        throw new Error('Failed to parse transcript from Gemini');
      }

      if (!Array.isArray(segments) || segments.length === 0) {
        throw new Error('Gemini returned empty or invalid transcript');
      }

      // Format into captions
      const captions = segments.map((segment, index) => ({
        text: segment.text.trim(),
        startTime: parseFloat(segment.startTime) || index * 5,
        endTime: parseFloat(segment.endTime) || (index + 1) * 5,
        orderIndex: index,
      }));

      console.log(`[YouTubeService] Gemini generated ${captions.length} caption segments`);

      return {
        captions,
        originalLanguage: language,
        captionCount: captions.length,
        source: 'gemini'
      };
    } catch (error) {
      console.error('[YouTubeService] Gemini transcript generation failed:', error);
      throw new Error(`Failed to generate transcript: ${error.message}. The video might not have captions available.`);
    }
  }

  /**
   * Validate YouTube URL/ID
   */
  async validateVideo(urlOrId) {
    try {
      const videoId = this.extractVideoId(urlOrId);
      const info = await this.getVideoInfo(videoId);
      
      return {
        valid: true,
        videoId,
        ...info
      };
    } catch (error) {
      return {
        valid: false,
        error: error.message
      };
    }
  }
}

module.exports = new YouTubeService();
