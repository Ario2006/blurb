'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { youtubeApi, captionApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface Caption {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  orderIndex: number;
}

interface TransformMode {
  key: string;
  code: string;
  name: string;
  prompt: string;
}

interface Video {
  id: string;
  title: string;
  youtubeVideoId: string | null;
  youtubeUrl: string | null;
  thumbnailUrl: string | null;
  language: string | null;
  status: string;
  captions: Caption[];
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  hinglish: 'Hinglish',
  'hi-roman': 'Hindi (Roman)',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  pt: 'Portuguese',
  ru: 'Russian',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Chinese',
  ar: 'Arabic',
  ta: 'Tamil',
  te: 'Telugu',
  bn: 'Bengali',
  mr: 'Marathi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  'en-formal': 'Formal English',
  'en-simple': 'Simple English',
};

export default function VideoEditorPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const captionsContainerRef = useRef<HTMLDivElement>(null);

  const [video, setVideo] = useState<Video | null>(null);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [modes, setModes] = useState<TransformMode[]>([]);
  const [selectedMode, setSelectedMode] = useState('hinglish');
  const [isLoading, setIsLoading] = useState(true);
  const [isTransforming, setIsTransforming] = useState(false);
  const [editingCaption, setEditingCaption] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Show toast notification
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchVideo = useCallback(async () => {
    try {
      const res = await youtubeApi.getOne(id);
      setVideo(res.data.data);
      setCaptions(res.data.data.captions || []);
    } catch (error) {
      console.error('Failed to fetch video:', error);
      router.push('/dashboard');
    } finally {
      setIsLoading(false);
    }
  }, [id, router]);

  const fetchModes = useCallback(async () => {
    try {
      const res = await youtubeApi.getModes();
      setModes(res.data.data || []);
    } catch (error) {
      console.error('Failed to fetch modes:', error);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && id) {
      fetchVideo();
      fetchModes();
    }
  }, [user, id, fetchVideo, fetchModes]);

  const handleTransform = async () => {
    if (!video || !selectedMode) return;
    
    setIsTransforming(true);
    try {
      const res = await youtubeApi.transform(video.id, selectedMode);
      setVideo(res.data.data);
      setCaptions(res.data.data.captions || []);
      showToast(`Captions transformed to ${LANGUAGE_NAMES[selectedMode] || selectedMode}!`, 'success');
    } catch (error: unknown) {
      console.error('Failed to transform:', error);
      const errorMessage = error instanceof Error ? error.message : 'Transformation failed. Please try again.';
      showToast(errorMessage, 'error');
    } finally {
      setIsTransforming(false);
    }
  };

  const handleEditCaption = (caption: Caption) => {
    setEditingCaption(caption.id);
    setEditText(caption.text);
  };

  const handleSaveCaption = async (captionId: string) => {
    setSaving(true);
    try {
      await captionApi.update(captionId, { text: editText });
      setCaptions((prev) =>
        prev.map((c) => (c.id === captionId ? { ...c, text: editText } : c))
      );
      setEditingCaption(null);
      showToast('Caption saved!', 'success');
    } catch (error) {
      console.error('Failed to update caption:', error);
      showToast('Failed to save caption', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCaption = async (captionId: string) => {
    if (!confirm('Are you sure you want to delete this caption?')) return;
    try {
      await captionApi.delete(captionId);
      setCaptions((prev) => prev.filter((c) => c.id !== captionId));
      showToast('Caption deleted', 'success');
    } catch (error) {
      console.error('Failed to delete caption:', error);
      showToast('Failed to delete caption', 'error');
    }
  };

  const handleGetSummary = async () => {
    if (!video) return;
    setLoadingSummary(true);
    try {
      const res = await youtubeApi.getSummary(video.id);
      setSummary(res.data.data.summary);
      showToast('Summary generated!', 'success');
    } catch (error) {
      console.error('Failed to get summary:', error);
      showToast('Failed to generate summary', 'error');
    } finally {
      setLoadingSummary(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const exportSRT = () => {
    let srtContent = '';
    captions.forEach((caption, index) => {
      const startTime = formatSRTTime(caption.startTime);
      const endTime = formatSRTTime(caption.endTime);
      srtContent += `${index + 1}\n${startTime} --> ${endTime}\n${caption.text}\n\n`;
    });
    
    const blob = new Blob([srtContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${video?.title || 'captions'}_${video?.language || 'en'}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportTXT = () => {
    const txtContent = captions.map(c => c.text).join('\n\n');
    const blob = new Blob([txtContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${video?.title || 'transcript'}_${video?.language || 'en'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatSRTTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
  };

  const copyToClipboard = () => {
    const text = captions.map(c => c.text).join('\n\n');
    navigator.clipboard.writeText(text);
    showToast('Transcript copied to clipboard!', 'success');
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!video) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-white">Video not found</div>
      </div>
    );
  }

  // Group modes by category for better UX
  const popularModes = modes.filter(m => ['hinglish', 'hi', 'hi-roman', 'en'].includes(m.code));
  const indianLangModes = modes.filter(m => ['ta', 'te', 'bn', 'mr', 'gu', 'pa'].includes(m.code));
  const otherModes = modes.filter(m => !['hinglish', 'hi', 'hi-roman', 'en', 'ta', 'te', 'bn', 'mr', 'gu', 'pa'].includes(m.code));

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-lg shadow-lg ${
          toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
        } text-white flex items-center gap-2 animate-fade-in`}>
          {toast.type === 'success' ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/dashboard')}
              className="text-gray-400 hover:text-white transition-colors"
            >
              ← Back
            </button>
            <h1 className="text-xl font-semibold text-white truncate max-w-md">{video.title}</h1>
            {video.language && (
              <span className="px-2 py-1 bg-blue-600 text-xs text-white rounded">
                {LANGUAGE_NAMES[video.language] || video.language}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={copyToClipboard}
              className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded text-sm transition-colors"
              title="Copy to clipboard"
            >
              📋 Copy
            </button>
            <button
              onClick={exportTXT}
              className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded text-sm transition-colors"
            >
              Export TXT
            </button>
            <button
              onClick={exportSRT}
              className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-medium transition-colors"
            >
              Export SRT
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column - Video & Transform */}
          <div className="space-y-6">
            {/* YouTube Embed */}
            <div className="bg-black rounded-lg overflow-hidden aspect-video">
              {video.youtubeVideoId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${video.youtubeVideoId}`}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-500">
                  Video not available
                </div>
              )}
            </div>

            {/* Transform Section */}
            <div className="bg-gray-800 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-white mb-4">
                🌐 Transform Transcript
              </h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">
                    Select Language/Mode
                  </label>
                  <select
                    value={selectedMode}
                    onChange={(e) => setSelectedMode(e.target.value)}
                    className="w-full px-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <optgroup label="⭐ Popular">
                      {popularModes.map((mode) => (
                        <option key={mode.code} value={mode.code}>
                          {mode.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="🇮🇳 Indian Languages">
                      {indianLangModes.map((mode) => (
                        <option key={mode.code} value={mode.code}>
                          {mode.name}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="🌍 Other Languages">
                      {otherModes.map((mode) => (
                        <option key={mode.code} value={mode.code}>
                          {mode.name}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <button
                  onClick={handleTransform}
                  disabled={isTransforming || captions.length === 0}
                  className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {isTransforming ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-white"></div>
                      Transforming with Gemini AI...
                    </>
                  ) : (
                    <>
                      ✨ Transform to {LANGUAGE_NAMES[selectedMode] || selectedMode}
                    </>
                  )}
                </button>

                <p className="text-gray-500 text-sm text-center">
                  Powered by Gemini 2.5 Flash AI
                </p>
              </div>
            </div>

            {/* Summary Section */}
            <div className="bg-gray-800 rounded-lg p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-white">📝 Video Summary</h2>
                <button
                  onClick={handleGetSummary}
                  disabled={loadingSummary || captions.length === 0}
                  className="px-3 py-1 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white text-sm rounded transition-colors"
                >
                  {loadingSummary ? 'Generating...' : 'Generate'}
                </button>
              </div>
              {summary ? (
                <p className="text-gray-300">{summary}</p>
              ) : (
                <p className="text-gray-500 text-sm">
                  Click &quot;Generate&quot; to create an AI-powered summary of this video.
                </p>
              )}
            </div>
          </div>

          {/* Right Column - Captions */}
          <div className="bg-gray-800 rounded-lg p-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-white">
                Transcript ({captions.length} segments)
              </h2>
            </div>
            
            {captions.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p>No transcript available</p>
                <p className="text-sm mt-2">This video might not have captions enabled on YouTube.</p>
              </div>
            ) : (
              <div 
                ref={captionsContainerRef}
                className="space-y-2 max-h-[700px] overflow-y-auto pr-2"
              >
                {captions.map((caption) => (
                  <div
                    key={caption.id}
                    className="p-3 rounded bg-gray-700 hover:bg-gray-600 transition-colors"
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="text-xs text-blue-400 font-mono">
                        {formatTime(caption.startTime)}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEditCaption(caption)}
                          className="text-xs text-gray-400 hover:text-blue-400"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteCaption(caption.id)}
                          className="text-xs text-gray-400 hover:text-red-400"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    
                    {editingCaption === caption.id ? (
                      <div className="flex gap-2 mt-2">
                        <input
                          type="text"
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          className="flex-1 bg-gray-800 text-white px-2 py-1 rounded text-sm border border-gray-600 focus:outline-none focus:border-blue-500"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSaveCaption(caption.id)}
                          disabled={saving}
                          className="text-green-400 text-sm px-2 disabled:opacity-50"
                        >
                          {saving ? '...' : 'Save'}
                        </button>
                        <button
                          onClick={() => setEditingCaption(null)}
                          className="text-gray-400 text-sm px-2"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <p className="text-white text-sm leading-relaxed">{caption.text}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
