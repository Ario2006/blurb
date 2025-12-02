const prisma = require('../config/db');
const { getVideoMetadata, deleteFile } = require('../utils/videoProcessor');
const {
  buildPaginationOptions,
  buildSortingOptions,
  buildFilterOptions,
  createPaginationMeta,
} = require('../utils/pagination');
const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const path = require('path');

// Filter configuration for videos
const VIDEO_FILTER_CONFIG = {
  title: { type: 'contains', field: 'title' },
  status: { type: 'equals', field: 'status' },
  createdAt: { type: 'dateRange', field: 'createdAt' },
};

// Allowed sort fields for videos
const VIDEO_SORT_FIELDS = ['createdAt', 'title', 'duration', 'size', 'updatedAt'];

/**
 * Create a new video entry after upload
 */
const createVideo = async (userId, file, title) => {
  // Get video metadata
  let metadata = {};
  try {
    metadata = await getVideoMetadata(file.path);
  } catch (error) {
    console.error('Failed to extract metadata:', error);
  }

  const video = await prisma.video.create({
    data: {
      title: title || file.originalname,
      filename: file.filename,
      filepath: file.path,
      mimetype: file.mimetype,
      size: file.size,
      duration: metadata.duration || null,
      userId,
    },
    include: {
      _count: {
        select: { captions: true },
      },
    },
  });

  return video;
};

/**
 * Get all videos for a user with pagination, sorting, and filtering
 */
const getVideos = async (userId, query) => {
  // Build filter conditions
  const filterWhere = buildFilterOptions(query, VIDEO_FILTER_CONFIG);
  
  // Add user filter
  const where = {
    ...filterWhere,
    userId,
  };

  // Handle date range filters manually
  if (query.createdAtFrom || query.createdAtTo) {
    where.createdAt = {};
    if (query.createdAtFrom) {
      where.createdAt.gte = new Date(query.createdAtFrom);
    }
    if (query.createdAtTo) {
      where.createdAt.lte = new Date(query.createdAtTo);
    }
  }

  // Get total count for pagination
  const total = await prisma.video.count({ where });

  // Build pagination and sorting
  const paginationOptions = buildPaginationOptions(query);
  const sortingOptions = buildSortingOptions(query, VIDEO_SORT_FIELDS);

  // Fetch videos
  const videos = await prisma.video.findMany({
    where,
    ...paginationOptions,
    ...sortingOptions,
    include: {
      _count: {
        select: { captions: true },
      },
    },
  });

  // Create pagination metadata
  const meta = createPaginationMeta(total, query);

  return { videos, meta };
};

/**
 * Get a single video by ID
 */
const getVideoById = async (videoId, userId) => {
  const video = await prisma.video.findFirst({
    where: {
      id: videoId,
      userId,
    },
    include: {
      captions: {
        orderBy: { orderIndex: 'asc' },
      },
      style: true,
      _count: {
        select: { captions: true },
      },
    },
  });

  if (!video) {
    throw { status: 404, message: 'Video not found' };
  }

  return video;
};

/**
 * Update video details
 */
const updateVideo = async (videoId, userId, data) => {
  // Check if video exists and belongs to user
  const existing = await prisma.video.findFirst({
    where: { id: videoId, userId },
  });

  if (!existing) {
    throw { status: 404, message: 'Video not found' };
  }

  const video = await prisma.video.update({
    where: { id: videoId },
    data: {
      ...(data.title && { title: data.title }),
      ...(data.status && { status: data.status }),
    },
    include: {
      _count: {
        select: { captions: true },
      },
    },
  });

  return video;
};

/**
 * Delete a video and its associated files
 */
const deleteVideo = async (videoId, userId) => {
  // Check if video exists and belongs to user
  const video = await prisma.video.findFirst({
    where: { id: videoId, userId },
  });

  if (!video) {
    throw { status: 404, message: 'Video not found' };
  }

  // Delete video file
  await deleteFile(video.filepath);

  // Delete audio file if exists
  const audioPath = path.join(
    __dirname,
    '../uploads/audio',
    `${path.basename(video.filename, path.extname(video.filename))}.wav`
  );
  await deleteFile(audioPath);

  // Delete exported video with burned captions if exists
  const exportedVideoPath = path.join(
    __dirname,
    '../uploads/exports',
    `${videoId}_burned.mp4`
  );
  await deleteFile(exportedVideoPath);

  // Delete SRT caption file if exists
  const srtPath = path.join(
    __dirname,
    '../uploads/exports',
    `${videoId}.srt`
  );
  await deleteFile(srtPath);

  // Also check /tmp for SRT files (used during export)
  const tmpSrtPath = `/tmp/${videoId}.srt`;
  await deleteFile(tmpSrtPath);

  // Delete video record (cascades to captions and style)
  await prisma.video.delete({
    where: { id: videoId },
  });

  return { message: 'Video deleted successfully' };
};

/**
 * Get user's storage usage
 */
const getStorageUsage = async (userId) => {
  const result = await prisma.video.aggregate({
    where: { userId },
    _sum: { size: true },
    _count: { id: true },
  });

  return {
    totalSize: result._sum.size || 0,
    totalVideos: result._count.id || 0,
  };
};

module.exports = {
  createVideo,
  getVideos,
  getVideoById,
  updateVideo,
  deleteVideo,
  getStorageUsage,
  exportWithBurnedCaptions: async (videoId, userId) => {
    // Validate video and ownership
    const video = await prisma.video.findFirst({
      where: { id: videoId, userId },
      include: { captions: { orderBy: { orderIndex: 'asc' } } },
    });

    if (!video) throw { status: 404, message: 'Video not found' };
    if (!video.filepath) throw { status: 400, message: 'Video file path not found' };

    const captions = video.captions || [];
    if (captions.length === 0) throw { status: 400, message: 'No captions available to export' };

    // Build SRT content
    const srtEntries = captions.map((c, i) => {
      const start = formatSRTTime(c.startTime || 0);
      const end = formatSRTTime(c.endTime || (c.startTime || 0) + 2);
      const text = (c.text || '').replace(/\r?\n/g, ' ');
      return `${i + 1}\n${start} --> ${end}\n${text}\n`;
    }).join('\n');

    const exportsDir = path.join(__dirname, '../uploads/exports');
    if (!fs.existsSync(exportsDir)) fs.mkdirSync(exportsDir, { recursive: true });

    // Use /tmp for the SRT file to avoid path escaping issues with FFmpeg
    const srtPath = `/tmp/${video.id}.srt`;
    fs.writeFileSync(srtPath, srtEntries, 'utf-8');

    const inputPath = video.filepath;
    const outputPath = path.join(exportsDir, `${video.id}_burned.mp4`);

    // If an existing output exists, delete it first
    try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch (e) {}

    // Run ffmpeg to burn subtitles
    await new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions(['-c:v libx264', '-crf 23', '-preset veryfast'])
        .videoCodec('libx264')
        .audioCodec('copy')
        .outputOptions([`-vf`, `subtitles=${srtPath}`])
        .on('start', (cmd) => console.log('[VideoService] ffmpeg start:', cmd))
        .on('error', (err) => {
          console.error('[VideoService] ffmpeg error:', err.message);
          reject(new Error(`Failed to export video: ${err.message}`));
        })
        .on('end', () => {
          console.log('[VideoService] ffmpeg finished, output:', outputPath);
          // Clean up temp SRT file
          try { fs.unlinkSync(srtPath); } catch (e) {}
          resolve();
        })
        .save(outputPath);
    });

    return outputPath;
  }
};

function pad(num, size = 2) {
  return String(num).padStart(size, '0');
}

function formatSRTTime(seconds = 0) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${String(ms).padStart(3, '0')}`;
}