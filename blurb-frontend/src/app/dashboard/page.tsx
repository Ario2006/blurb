'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { youtubeApi } from '@/lib/api';
import Link from 'next/link';

interface Video {
  id: string;
  title: string;
  status: string;
  youtubeVideoId: string | null;
  thumbnailUrl: string | null;
  language: string | null;
  createdAt: string;
  _count: { captions: number };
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

type SortOption = 'newest' | 'oldest' | 'title';
type FilterOption = 'all' | 'TRANSCRIBED' | 'PROCESSING' | 'FAILED';

export default function DashboardPage() {
  const { user, isLoading: authLoading, logout } = useAuth();
  const [videos, setVideos] = useState<Video[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [filterStatus, setFilterStatus] = useState<FilterOption>('all');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const router = useRouter();

  // Show toast notification
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchVideos = useCallback(async (searchTerm?: string) => {
    try {
      setIsLoading(true);
      const res = await youtubeApi.getAll({ limit: 100, search: searchTerm || undefined });
      setVideos(res.data.data?.videos || []);
    } catch (error: unknown) {
      console.error('Failed to fetch videos:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to load videos';
      showToast(errorMessage, 'error');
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

  // Debounced search
  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      fetchVideos(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, user, fetchVideos]);

  // Sort and filter videos locally
  const processedVideos = videos
    .filter(video => filterStatus === 'all' || video.status === filterStatus)
    .sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'title':
          return a.title.localeCompare(b.title);
        default:
          return 0;
      }
    });

  const handleDelete = async (videoId: string) => {
    if (!confirm('Are you sure you want to delete this video? This cannot be undone.')) return;
    
    setIsDeleting(videoId);
    try {
      await youtubeApi.delete(videoId);
      setVideos((prev) => prev.filter((v) => v.id !== videoId));
      showToast('Video deleted successfully', 'success');
    } catch (error: unknown) {
      console.error('Failed to delete video:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to delete video';
      showToast(errorMessage, 'error');
    } finally {
      setIsDeleting(null);
    }
  };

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
          <div className="flex items-center gap-3">
            <svg className="w-8 h-8 text-red-500" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
            </svg>
            <h1 className="text-2xl font-bold text-white">Blurb AI</h1>
          </div>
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
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-white mb-4">
            YouTube Transcript Generator
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto mb-6">
            Get transcripts from any YouTube video instantly. Transform them to Hinglish, 
            Hindi, or 20+ other languages using AI.
          </p>
          <Link
            href="/add"
            className="inline-flex items-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
            </svg>
            Add YouTube Video
          </Link>
        </div>

        {/* Search & Filter */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search */}
            <div className="flex-1 relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search videos by title..."
                className="w-full pl-10 pr-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            {/* Sort */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="title">Title A-Z</option>
            </select>
            
            {/* Filter */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as FilterOption)}
              className="px-4 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="TRANSCRIBED">✓ Transcribed</option>
              <option value="PROCESSING">⏳ Processing</option>
              <option value="FAILED">✗ Failed</option>
            </select>
          </div>
          
          {/* Results count */}
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-400">
              Showing {processedVideos.length} of {videos.length} video{videos.length !== 1 ? 's' : ''}
              {filterStatus !== 'all' && ` (filtered by ${filterStatus.toLowerCase()})`}
            </span>
            {search && (
              <button
                onClick={() => setSearch('')}
                className="text-blue-400 hover:text-blue-300"
              >
                Clear search
              </button>
            )}
          </div>
        </div>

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

        {/* Videos Grid */}
        {isLoading ? (
          <div className="text-gray-400 text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mx-auto mb-4"></div>
            Loading videos...
          </div>
        ) : processedVideos.length === 0 ? (
          <div className="text-center py-12 bg-gray-800 rounded-lg">
            <svg className="w-16 h-16 text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            {videos.length === 0 ? (
              <>
                <p className="text-gray-400 mb-4">No videos yet</p>
                <Link
                  href="/add"
                  className="text-blue-400 hover:underline"
                >
                  Add your first YouTube video →
                </Link>
              </>
            ) : (
              <>
                <p className="text-gray-400 mb-2">No videos match your filters</p>
                <button
                  onClick={() => { setSearch(''); setFilterStatus('all'); }}
                  className="text-blue-400 hover:underline"
                >
                  Clear filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {processedVideos.map((video) => (
              <div
                key={video.id}
                className="bg-gray-800 rounded-lg overflow-hidden group hover:ring-2 hover:ring-blue-500 transition-all"
              >
                {/* Thumbnail */}
                <div 
                  className="relative aspect-video bg-gray-700 cursor-pointer"
                  onClick={() => router.push(`/video/${video.id}`)}
                >
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <svg className="w-12 h-12 text-gray-600" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M19.615 3.184c-3.604-.246-11.631-.245-15.23 0-3.897.266-4.356 2.62-4.385 8.816.029 6.185.484 8.549 4.385 8.816 3.6.245 11.626.246 15.23 0 3.897-.266 4.356-2.62 4.385-8.816-.029-6.185-.484-8.549-4.385-8.816zm-10.615 12.816v-8l8 3.993-8 4.007z"/>
                      </svg>
                    </div>
                  )}
                  
                  {/* Status Badge */}
                  <div className="absolute top-2 right-2">
                    <span className={`px-2 py-1 text-xs rounded ${
                      video.status === 'TRANSCRIBED' 
                        ? 'bg-green-500/80 text-white' 
                        : video.status === 'PROCESSING'
                        ? 'bg-yellow-500/80 text-black'
                        : video.status === 'FAILED'
                        ? 'bg-red-500/80 text-white'
                        : 'bg-gray-500/80 text-white'
                    }`}>
                      {video.status}
                    </span>
                  </div>

                  {/* Play Icon Overlay */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                    <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center">
                      <svg className="w-8 h-8 text-gray-900 ml-1" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z"/>
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Info */}
                <div className="p-4">
                  <h3 
                    className="text-white font-medium line-clamp-2 cursor-pointer hover:text-blue-400"
                    onClick={() => router.push(`/video/${video.id}`)}
                  >
                    {video.title}
                  </h3>
                  
                  <div className="mt-2 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      {video.language && (
                        <span className="px-2 py-0.5 bg-blue-600/30 text-blue-400 rounded text-xs">
                          {LANGUAGE_NAMES[video.language] || video.language}
                        </span>
                      )}
                      <span className="text-gray-500">
                        {video._count.captions} captions
                      </span>
                    </div>
                    
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(video.id);
                      }}
                      disabled={isDeleting === video.id}
                      className="text-gray-500 hover:text-red-400 disabled:opacity-50 transition-colors"
                      title="Delete video"
                    >
                      {isDeleting === video.id ? (
                        <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-red-400"></div>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                    </button>
                  </div>

                  <p className="text-gray-500 text-xs mt-2">
                    {new Date(video.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
