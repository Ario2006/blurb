const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Gemini AI Service
 * Handles transcript translation and transformation using Gemini 2.5 Flash
 */
class GeminiService {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY;
    this.genAI = null;
    this.model = null;
  }

  /**
   * Initialize Gemini client (lazy initialization)
   */
  initialize() {
    if (!this.apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    if (!this.genAI) {
      this.genAI = new GoogleGenerativeAI(this.apiKey);
      // Using Gemini 2.5 Flash (latest available)
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    }

    return this.model;
  }

  /**
   * Available translation/transformation modes
   */
  static MODES = {
    // Standard translations
    ENGLISH: { code: 'en', name: 'English', prompt: 'Translate to English' },
    HINDI: { code: 'hi', name: 'Hindi', prompt: 'Translate to Hindi (Devanagari script)' },
    SPANISH: { code: 'es', name: 'Spanish', prompt: 'Translate to Spanish' },
    FRENCH: { code: 'fr', name: 'French', prompt: 'Translate to French' },
    GERMAN: { code: 'de', name: 'German', prompt: 'Translate to German' },
    PORTUGUESE: { code: 'pt', name: 'Portuguese', prompt: 'Translate to Portuguese' },
    RUSSIAN: { code: 'ru', name: 'Russian', prompt: 'Translate to Russian' },
    JAPANESE: { code: 'ja', name: 'Japanese', prompt: 'Translate to Japanese' },
    KOREAN: { code: 'ko', name: 'Korean', prompt: 'Translate to Korean' },
    CHINESE: { code: 'zh', name: 'Chinese (Simplified)', prompt: 'Translate to Simplified Chinese' },
    ARABIC: { code: 'ar', name: 'Arabic', prompt: 'Translate to Arabic' },
    
    // Special modes
    HINGLISH: { 
      code: 'hinglish', 
      name: 'Hinglish (Hindi-English Mix)', 
      prompt: 'Convert to Hinglish - a casual mix of Hindi and English commonly used in India. Use Roman script (English letters). Mix Hindi words naturally with English. Example: "Yaar, this is so cool, mujhe bahut pasand aaya!"'
    },
    ROMANIZED_HINDI: {
      code: 'hi-roman',
      name: 'Hindi (Roman Script)',
      prompt: 'Translate to Hindi but write in Roman/English script (transliteration). Example: "Namaste, aap kaise hain?"'
    },
    FORMAL_ENGLISH: {
      code: 'en-formal',
      name: 'Formal English',
      prompt: 'Rewrite in formal, professional English. Remove slang, filler words, and casual expressions.'
    },
    SIMPLE_ENGLISH: {
      code: 'en-simple',
      name: 'Simple English',
      prompt: 'Simplify to basic English suitable for beginners or non-native speakers. Use short sentences and common words.'
    },
    TAMIL: { code: 'ta', name: 'Tamil', prompt: 'Translate to Tamil' },
    TELUGU: { code: 'te', name: 'Telugu', prompt: 'Translate to Telugu' },
    BENGALI: { code: 'bn', name: 'Bengali', prompt: 'Translate to Bengali' },
    MARATHI: { code: 'mr', name: 'Marathi', prompt: 'Translate to Marathi' },
    GUJARATI: { code: 'gu', name: 'Gujarati', prompt: 'Translate to Gujarati' },
    PUNJABI: { code: 'pa', name: 'Punjabi', prompt: 'Translate to Punjabi' },
  };

  /**
   * Get all available modes for frontend dropdown
   */
  static getModes() {
    return Object.entries(GeminiService.MODES).map(([key, value]) => ({
      key,
      ...value
    }));
  }

  /**
   * Transform/translate captions using Gemini
   * @param {Array} captions - Array of caption objects with text, startTime, endTime
   * @param {string} modeCode - Mode code (e.g., 'hinglish', 'hi', 'en-formal')
   */
  async transformCaptions(captions, modeCode) {
    const model = this.initialize();
    
    // Find the mode
    const mode = Object.values(GeminiService.MODES).find(m => m.code === modeCode);
    if (!mode) {
      throw new Error(`Invalid mode: ${modeCode}. Available modes: ${Object.values(GeminiService.MODES).map(m => m.code).join(', ')}`);
    }

    // Process in batches to avoid token limits
    const BATCH_SIZE = 25;
    const transformedCaptions = [];

    for (let i = 0; i < captions.length; i += BATCH_SIZE) {
      const batch = captions.slice(i, i + BATCH_SIZE);
      const transformedBatch = await this.processBatch(batch, mode);
      transformedCaptions.push(...transformedBatch);
    }

    return transformedCaptions;
  }

  /**
   * Process a batch of captions
   */
  async processBatch(captions, mode) {
    const model = this.initialize();

    // Create input text with markers for each caption
    const inputLines = captions.map((c, idx) => `[${idx}] ${c.text}`).join('\n');

    const prompt = `${mode.prompt}

IMPORTANT RULES:
1. Maintain the exact same meaning and timing context
2. Keep the same number of lines - one output for each input
3. Each line starts with its index number in brackets like [0], [1], etc.
4. Do NOT add explanations, just the translated/transformed text
5. Keep it natural and conversational
6. Preserve any names, technical terms, or proper nouns

INPUT CAPTIONS:
${inputLines}

OUTPUT (same format with [index] prefix):`;

    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const outputText = response.text();

      // Parse the output
      const outputLines = outputText.trim().split('\n').filter(line => line.trim());
      
      return captions.map((caption, idx) => {
        // Find the corresponding output line
        const outputLine = outputLines.find(line => line.startsWith(`[${idx}]`));
        let transformedText = caption.text; // Default to original

        if (outputLine) {
          // Extract text after the index marker
          transformedText = outputLine.replace(/^\[\d+\]\s*/, '').trim();
        }

        return {
          ...caption,
          text: transformedText || caption.text,
        };
      });
    } catch (error) {
      console.error('[GeminiService] Batch processing error:', error);
      // Return original captions if transformation fails
      return captions;
    }
  }

  /**
   * Enhance/clean up captions (fix grammar, punctuation)
   */
  async enhanceCaptions(captions) {
    const model = this.initialize();

    const BATCH_SIZE = 25;
    const enhancedCaptions = [];

    for (let i = 0; i < captions.length; i += BATCH_SIZE) {
      const batch = captions.slice(i, i + BATCH_SIZE);
      
      const inputLines = batch.map((c, idx) => `[${idx}] ${c.text}`).join('\n');

      const prompt = `Clean up and enhance these video captions. Fix grammar, punctuation, and make them more readable while keeping the original meaning:

INPUT:
${inputLines}

OUTPUT (same format):`;

      try {
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const outputText = response.text();
        const outputLines = outputText.trim().split('\n').filter(line => line.trim());

        const processedBatch = batch.map((caption, idx) => {
          const outputLine = outputLines.find(line => line.startsWith(`[${idx}]`));
          let enhancedText = caption.text;

          if (outputLine) {
            enhancedText = outputLine.replace(/^\[\d+\]\s*/, '').trim();
          }

          return {
            ...caption,
            text: enhancedText || caption.text,
          };
        });

        enhancedCaptions.push(...processedBatch);
      } catch (error) {
        console.error('[GeminiService] Enhancement error:', error);
        enhancedCaptions.push(...batch);
      }
    }

    return enhancedCaptions;
  }

  /**
   * Generate a summary of the video based on captions
   */
  async generateSummary(captions, maxLength = 200) {
    const model = this.initialize();
    
    const fullText = captions.map(c => c.text).join(' ');
    
    const prompt = `Summarize this video transcript in ${maxLength} characters or less. Be concise and capture the main points:

${fullText.slice(0, 5000)}

SUMMARY:`;

    try {
      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text().trim();
    } catch (error) {
      console.error('[GeminiService] Summary generation error:', error);
      return null;
    }
  }
}

module.exports = new GeminiService();
module.exports.GeminiService = GeminiService;
