'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { youtubeApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface VideoInfo {
  valid: boolean;
  videoId?: string;
  title?: string;
  thumbnailUrl?: string;
  thumbnailHQ?: string;
  author?: string;
  error?: string;
}

export default function AddYouTubePage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  
  const [url, setUrl] = useState('');
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  const validateUrl = useCallback(async (urlToValidate: string) => {
    setIsValidating(true);
    setError('');
    try {
      const res = await youtubeApi.validate(urlToValidate);
      setVideoInfo(res.data.data);
    } catch {
      setVideoInfo({ valid: false, error: 'Invalid YouTube URL' });
    } finally {
      setIsValidating(false);
    }
  }, []);

  // Debounced URL validation
  useEffect(() => {
    const timer = setTimeout(() => {
      if (url.trim().length > 10) {
        validateUrl(url);
      } else {
        setVideoInfo(null);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [url, validateUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!videoInfo?.valid) {
      setError('Please enter a valid YouTube URL');
      return;
    }

    setIsAdding(true);
    setError('');

    try {
      const res = await youtubeApi.addVideo(url);
      const videoId = res.data.data.id;
      router.push(`/video/${videoId}`);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to add video';
      setError(errorMessage);
    } finally {
      setIsAdding(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-gray-400 hover:text-white transition-colors"
          >
            ← Back
          </button>
          <h1 className="text-xl font-semibold text-white">Add YouTube Video</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-gray-800 rounded-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* URL Input */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                YouTube Video URL
              </label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="mt-2 text-sm text-gray-400">
                Paste any YouTube video URL. We&apos;ll fetch the transcript automatically.
              </p>
            </div>

            {/* Validation Status */}
            {isValidating && (
              <div className="flex items-center gap-2 text-gray-400">
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-blue-500"></div>
                <span>Validating URL...</span>
              </div>
            )}

            {/* Video Preview */}
            {videoInfo && !isValidating && (
              <div className={`p-4 rounded-lg ${videoInfo.valid ? 'bg-gray-700' : 'bg-red-900/30'}`}>
                {videoInfo.valid ? (
                  <div className="flex gap-4">
                    <img
                      src={videoInfo.thumbnailHQ || videoInfo.thumbnailUrl}
                      alt={videoInfo.title}
                      className="w-48 h-auto rounded"
                    />
                    <div>
                      <h3 className="text-white font-medium">{videoInfo.title}</h3>
                      {videoInfo.author && (
                        <p className="text-gray-400 text-sm mt-1">{videoInfo.author}</p>
                      )}
                      <p className="text-green-400 text-sm mt-2">✓ Valid YouTube video</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-red-400">{videoInfo.error || 'Invalid YouTube URL'}</p>
                )}
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="p-4 bg-red-900/30 border border-red-500/50 rounded-lg">
                <p className="text-red-400">{error}</p>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={!videoInfo?.valid || isAdding}
              className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {isAdding ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                  Adding Video & Fetching Transcript...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
                  </svg>
                  Add Video & Get Transcript
                </>
              )}
            </button>
          </form>

          {/* Info */}
          <div className="mt-8 p-4 bg-gray-700/50 rounded-lg">
            <h4 className="text-white font-medium mb-2">How it works:</h4>
            <ol className="text-gray-400 text-sm space-y-2">
              <li>1. Paste a YouTube video URL above</li>
              <li>2. We&apos;ll automatically fetch the video&apos;s transcript</li>
              <li>3. Transform captions to Hinglish, Hindi, or 20+ other languages</li>
              <li>4. Edit captions and export as SRT file</li>
            </ol>
          </div>
        </div>
      </main>
    </div>
  );
}
