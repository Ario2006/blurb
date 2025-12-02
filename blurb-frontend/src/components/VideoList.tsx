'use client';

import { useState } from 'react';
import Link from 'next/link';
import { videoApi } from '@/lib/api';

interface Video {
  id: string;
  title: string;
  status: string;
  duration: number | null;
  createdAt: string;
  _count: { captions: number };
}

interface VideoListProps {
  videos: Video[];
  onRefresh: () => void;
}

const statusColors: Record<string, string> = {
  UPLOADED: 'bg-yellow-500',
  PROCESSING: 'bg-blue-500 animate-pulse',
  TRANSCRIBED: 'bg-green-500',
  FAILED: 'bg-red-500',
};

const statusLabels: Record<string, string> = {
  UPLOADED: 'Ready',
  PROCESSING: 'Processing...',
  TRANSCRIBED: 'Transcribed',
  FAILED: 'Failed',
};

const LANGUAGES = [
  { code: 'auto', name: 'Auto-detect' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ru', name: 'Russian' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ar', name: 'Arabic' },
  { code: 'hi', name: 'Hindi' },
];

export default function VideoList({ videos, onRefresh }: VideoListProps) {
  const [transcribing, setTranscribing] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleTranscribe = async (videoId: string) => {
    setTranscribing(videoId);
    try {
      const language = selectedLanguage[videoId] || 'auto';
      await videoApi.transcribe(videoId, language);
      onRefresh();
    } catch (error) {
      console.error('Transcription failed:', error);
      alert('Transcription failed. Please try again.');
    } finally {
      setTranscribing(null);
    }
  };

  const handleDelete = async (videoId: string) => {
    if (!confirm('Are you sure you want to delete this video?')) return;
    setDeleting(videoId);
    try {
      await videoApi.delete(videoId);
      onRefresh();
    } catch (error) {
      console.error('Delete failed:', error);
      alert('Failed to delete video.');
    } finally {
      setDeleting(null);
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (videos.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <svg
          className="mx-auto h-16 w-16 mb-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1}
            d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
          />
        </svg>
        <p className="text-lg">No videos yet</p>
        <p className="text-sm mt-1">Upload your first video to get started!</p>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {videos.map((video) => (
        <div
          key={video.id}
          className="bg-gray-800 rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="w-24 h-16 bg-gray-700 rounded flex items-center justify-center flex-shrink-0">
              <svg
                className="w-8 h-8 text-gray-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-white font-medium truncate max-w-xs">{video.title}</h3>
              <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-400">
                <span>{formatDuration(video.duration)}</span>
                <span
                  className={`px-2 py-0.5 rounded text-xs text-white ${
                    statusColors[video.status] || 'bg-gray-500'
                  }`}
                >
                  {statusLabels[video.status] || video.status}
                </span>
                {video._count.captions > 0 && (
                  <span>{video._count.captions} captions</span>
                )}
                <span>{formatDate(video.createdAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {video.status === 'UPLOADED' && (
              <>
                <select
                  value={selectedLanguage[video.id] || 'auto'}
                  onChange={(e) =>
                    setSelectedLanguage({ ...selectedLanguage, [video.id]: e.target.value })
                  }
                  className="px-2 py-2 bg-gray-700 border border-gray-600 rounded text-white text-sm focus:outline-none focus:border-blue-500"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleTranscribe(video.id)}
                  disabled={transcribing === video.id}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded disabled:opacity-50 text-sm font-medium transition-colors"
                >
                  {transcribing === video.id ? 'Transcribing...' : 'Transcribe'}
                </button>
              </>
            )}

            {video.status === 'PROCESSING' && (
              <span className="text-blue-400 text-sm">Processing...</span>
            )}
            
            {video._count.captions > 0 && (
              <Link
                href={`/video/${video.id}`}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded text-sm font-medium transition-colors"
              >
                View Captions
              </Link>
            )}
            
            <button
              onClick={() => handleDelete(video.id)}
              disabled={deleting === video.id}
              className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded text-sm font-medium transition-colors disabled:opacity-50"
            >
              {deleting === video.id ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
