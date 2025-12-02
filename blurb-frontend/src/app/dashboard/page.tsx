'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { videoApi } from '@/lib/api';
import VideoUpload from '@/components/VideoUpload';
import VideoList from '@/components/VideoList';

interface Video {
  id: string;
  title: string;
  status: string;
  duration: number | null;
  createdAt: string;
  _count: { captions: number };
}

export default function DashboardPage() {
  const { user, isLoading: authLoading, logout } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const fetchVideos = useCallback(async () => {
    try {
      const res = await videoApi.getAll({ limit: 50 });
      setVideos(res.data.data || []);
    } catch (error) {
      console.error('Failed to fetch videos:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      fetchVideos();
    }
  }, [user, fetchVideos]);

  // Separate effect for polling - only when there are processing videos
  useEffect(() => {
    if (!user) return;
    
    const hasProcessing = videos.some(v => v.status === 'PROCESSING');
    if (!hasProcessing) return;

    const interval = setInterval(() => {
      fetchVideos();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [user, videos.length, fetchVideos]); // Only re-run when video count changes

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-white">Blurb AI</h1>
          <div className="flex items-center gap-4">
            <span className="text-gray-300 hidden sm:inline">{user.email}</span>
            <button
              onClick={logout}
              className="text-gray-400 hover:text-white transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-white mb-4">Upload Video</h2>
          <VideoUpload onUploadSuccess={fetchVideos} />
        </div>
        
        <div>
          <h2 className="text-lg font-semibold text-white mb-4">
            Your Videos {videos.length > 0 && `(${videos.length})`}
          </h2>
          {isLoading ? (
            <div className="text-gray-400 text-center py-8">Loading videos...</div>
          ) : (
            <VideoList videos={videos} onRefresh={fetchVideos} />
          )}
        </div>
      </main>
    </div>
  );
}
