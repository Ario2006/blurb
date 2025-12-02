'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { videoApi, captionApi } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface Caption {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  orderIndex: number;
}

interface Video {
  id: string;
  title: string;
  filepath: string;
  status: string;
  captions: Caption[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:8080';

export default function VideoEditorPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const playerRef = useRef<HTMLVideoElement | null>(null);

  const [video, setVideo] = useState<Video | null>(null);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [editingCaption, setEditingCaption] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchVideo = useCallback(async () => {
    try {
      const res = await videoApi.getOne(id);
      setVideo(res.data.data);
      setCaptions(res.data.data.captions || []);
    } catch (error) {
      console.error('Failed to fetch video:', error);
      router.push('/dashboard');
    } finally {
      setIsLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && id) {
      fetchVideo();
    }
  }, [user, id, fetchVideo]);

  const getCurrentCaption = () => {
    return captions.find(
      (c) => currentTime >= c.startTime && currentTime <= c.endTime
    );
  };

  const handleCaptionClick = (caption: Caption) => {
    if (playerRef.current) {
      playerRef.current.currentTime = caption.startTime;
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
    } catch (error) {
      console.error('Failed to update caption:', error);
      alert('Failed to save caption');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCaption = async (captionId: string) => {
    if (!confirm('Are you sure you want to delete this caption?')) return;
    try {
      await captionApi.delete(captionId);
      setCaptions((prev) => prev.filter((c) => c.id !== captionId));
    } catch (error) {
      console.error('Failed to delete caption:', error);
      alert('Failed to delete caption');
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  const handleExportVideo = async () => {
    if (!video) return;
    setExporting(true);
    try {
      const res = await videoApi.exportVideo(video.id);
      const blob = new Blob([res.data], { type: 'video/mp4' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${video.title || 'video'}_with_captions.mp4`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export video:', error);
      alert('Failed to export video with captions. Please try again.');
    } finally {
      setExporting(false);
    }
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
    a.download = `${video?.title || 'captions'}.srt`;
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

  const currentCaption = getCurrentCaption();
  const filename = video.filepath.split('/').pop();
  const videoUrl = `${API_BASE}/uploads/videos/${filename}`;

  console.log('Video URL:', videoUrl); // Debug log

  return (
    <div className="min-h-screen bg-gray-900">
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
          </div>
          <div className="flex gap-2">
            <button
              onClick={exportSRT}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-medium transition-colors"
            >
              Export SRT
            </button>
            <button
              onClick={handleExportVideo}
              disabled={exporting || captions.length === 0}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded text-sm font-medium transition-colors disabled:opacity-50"
            >
              {exporting ? 'Exporting...' : 'Download Video'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Video Player */}
          <div>
            <div className="relative bg-black rounded-lg overflow-hidden aspect-video">
              <video
                ref={playerRef as React.RefObject<HTMLVideoElement>}
                src={videoUrl}
                className="w-full h-full"
                controls
                playsInline
                preload="metadata"
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={(e) => {
                  console.error('Video error:', e.currentTarget.error);
                  alert(`Video failed to load. URL: ${videoUrl}`);
                }}
                onLoadedMetadata={() => console.log('Video metadata loaded')}
              />
              
              {/* Caption Overlay */}
              {currentCaption && (
                <div className="absolute bottom-16 left-0 right-0 text-center px-4 pointer-events-none">
                  <span className="bg-black/80 text-white px-4 py-2 rounded text-lg inline-block max-w-full">
                    {currentCaption.text}
                  </span>
                </div>
              )}
            </div>
            
            <div className="mt-4 text-gray-400 text-sm">
              Current time: {formatTime(currentTime)} | Video URL: <a href={videoUrl} target="_blank" className="text-blue-400 underline">{filename}</a>
            </div>
          </div>

          {/* Caption Editor */}
          <div className="bg-gray-800 rounded-lg p-4 max-h-[600px] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-white">
                Captions ({captions.length})
              </h2>
            </div>
            
            {captions.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                No captions available
              </div>
            ) : (
              <div className="space-y-2">
                {captions.map((caption) => (
                  <div
                    key={caption.id}
                    className={`p-3 rounded cursor-pointer transition-colors ${
                      currentCaption?.id === caption.id
                        ? 'bg-blue-600/30 border border-blue-500'
                        : 'bg-gray-700 hover:bg-gray-600'
                    }`}
                    onClick={() => handleCaptionClick(caption)}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="text-xs text-gray-400">
                        {formatTime(caption.startTime)} → {formatTime(caption.endTime)}
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditCaption(caption);
                          }}
                          className="text-xs text-blue-400 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCaption(caption.id);
                          }}
                          className="text-xs text-red-400 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    
                    {editingCaption === caption.id ? (
                      <div className="flex gap-2 mt-2" onClick={(e) => e.stopPropagation()}>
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
                      <p className="text-white text-sm">{caption.text}</p>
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
