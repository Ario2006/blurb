const prisma = require('../config/db');
const {
  buildPaginationOptions,
  buildSortingOptions,
  createPaginationMeta,
} = require('../utils/pagination');

// Allowed sort fields for captions
const CAPTION_SORT_FIELDS = ['orderIndex', 'startTime', 'endTime', 'createdAt'];

/**
 * Verify video ownership
 */
const verifyVideoOwnership = async (videoId, userId) => {
  const video = await prisma.video.findFirst({
    where: { id: videoId, userId },
  });

  if (!video) {
    throw { status: 404, message: 'Video not found' };
  }

  return video;
};

/**
 * Get all captions for a video with pagination, sorting, and filtering
 */
const getCaptions = async (videoId, userId, query) => {
  // Verify video ownership
  await verifyVideoOwnership(videoId, userId);

  // Build where clause with filters
  const where = { videoId };

  // Filter by language
  if (query.language) {
    where.language = query.language;
  }

  // Filter by time range
  if (query.startTimeFrom || query.startTimeTo) {
    where.startTime = {};
    if (query.startTimeFrom) {
      where.startTime.gte = parseFloat(query.startTimeFrom);
    }
    if (query.startTimeTo) {
      where.startTime.lte = parseFloat(query.startTimeTo);
    }
  }

  // Search in text
  if (query.search) {
    where.text = {
      contains: query.search,
      mode: 'insensitive',
    };
  }

  // Get total count
  const total = await prisma.caption.count({ where });

  // Build pagination and sorting
  const paginationOptions = buildPaginationOptions(query);
  const sortingOptions = buildSortingOptions(query, CAPTION_SORT_FIELDS);

  // Default sort by orderIndex if not specified
  if (!query.sortBy) {
    sortingOptions.orderBy = { orderIndex: 'asc' };
  }

  // Fetch captions
  const captions = await prisma.caption.findMany({
    where,
    ...paginationOptions,
    ...sortingOptions,
  });

  // Create pagination metadata
  const meta = createPaginationMeta(total, query);

  return { captions, meta };
};

/**
 * Get a single caption by ID
 */
const getCaptionById = async (captionId, userId) => {
  const caption = await prisma.caption.findUnique({
    where: { id: captionId },
    include: {
      video: {
        select: { userId: true },
      },
    },
  });

  if (!caption) {
    throw { status: 404, message: 'Caption not found' };
  }

  if (caption.video.userId !== userId) {
    throw { status: 403, message: 'Access denied' };
  }

  // Remove video from response
  const { video, ...captionData } = caption;
  return captionData;
};

/**
 * Create a new caption
 */
const createCaption = async (videoId, userId, data) => {
  // Verify video ownership
  await verifyVideoOwnership(videoId, userId);

  // Get the highest orderIndex for this video
  const lastCaption = await prisma.caption.findFirst({
    where: { videoId },
    orderBy: { orderIndex: 'desc' },
    select: { orderIndex: true },
  });

  const orderIndex = data.orderIndex ?? (lastCaption ? lastCaption.orderIndex + 1 : 0);

  const caption = await prisma.caption.create({
    data: {
      text: data.text,
      startTime: data.startTime,
      endTime: data.endTime,
      orderIndex,
      language: data.language || 'en',
      videoId,
    },
  });

  return caption;
};

/**
 * Create multiple captions at once (bulk insert)
 */
const createCaptionsBulk = async (videoId, userId, captionsData) => {
  // Verify video ownership
  await verifyVideoOwnership(videoId, userId);

  // Prepare captions with orderIndex
  const captions = captionsData.map((caption, index) => ({
    text: caption.text,
    startTime: caption.startTime,
    endTime: caption.endTime,
    orderIndex: caption.orderIndex ?? index,
    language: caption.language || 'en',
    videoId,
  }));

  // Bulk create
  const result = await prisma.caption.createMany({
    data: captions,
  });

  return { count: result.count };
};

/**
 * Update a caption
 */
const updateCaption = async (captionId, userId, data) => {
  // Verify ownership
  const existing = await prisma.caption.findUnique({
    where: { id: captionId },
    include: {
      video: {
        select: { userId: true },
      },
    },
  });

  if (!existing) {
    throw { status: 404, message: 'Caption not found' };
  }

  if (existing.video.userId !== userId) {
    throw { status: 403, message: 'Access denied' };
  }

  const caption = await prisma.caption.update({
    where: { id: captionId },
    data: {
      ...(data.text !== undefined && { text: data.text }),
      ...(data.startTime !== undefined && { startTime: data.startTime }),
      ...(data.endTime !== undefined && { endTime: data.endTime }),
      ...(data.orderIndex !== undefined && { orderIndex: data.orderIndex }),
      ...(data.language !== undefined && { language: data.language }),
    },
  });

  return caption;
};

/**
 * Delete a caption
 */
const deleteCaption = async (captionId, userId) => {
  // Verify ownership
  const existing = await prisma.caption.findUnique({
    where: { id: captionId },
    include: {
      video: {
        select: { userId: true },
      },
    },
  });

  if (!existing) {
    throw { status: 404, message: 'Caption not found' };
  }

  if (existing.video.userId !== userId) {
    throw { status: 403, message: 'Access denied' };
  }

  await prisma.caption.delete({
    where: { id: captionId },
  });

  return { message: 'Caption deleted successfully' };
};

/**
 * Delete all captions for a video
 */
const deleteAllCaptions = async (videoId, userId) => {
  // Verify video ownership
  await verifyVideoOwnership(videoId, userId);

  const result = await prisma.caption.deleteMany({
    where: { videoId },
  });

  return { count: result.count, message: 'All captions deleted successfully' };
};

/**
 * Bulk update captions (for reordering)
 */
const updateCaptionsBulk = async (videoId, userId, updates) => {
  // Verify video ownership
  await verifyVideoOwnership(videoId, userId);

  // Use transaction for bulk update
  const results = await prisma.$transaction(
    updates.map((update) =>
      prisma.caption.update({
        where: { id: update.id },
        data: {
          ...(update.text !== undefined && { text: update.text }),
          ...(update.startTime !== undefined && { startTime: update.startTime }),
          ...(update.endTime !== undefined && { endTime: update.endTime }),
          ...(update.orderIndex !== undefined && { orderIndex: update.orderIndex }),
        },
      })
    )
  );

  return { count: results.length, captions: results };
};

/**
 * Shift caption times (useful for adjusting sync)
 */
const shiftCaptionTimes = async (videoId, userId, offsetSeconds) => {
  // Verify video ownership
  await verifyVideoOwnership(videoId, userId);

  // Get all captions
  const captions = await prisma.caption.findMany({
    where: { videoId },
  });

  // Update all captions with offset
  const results = await prisma.$transaction(
    captions.map((caption) =>
      prisma.caption.update({
        where: { id: caption.id },
        data: {
          startTime: Math.max(0, caption.startTime + offsetSeconds),
          endTime: Math.max(0, caption.endTime + offsetSeconds),
        },
      })
    )
  );

  return { count: results.length, message: `Shifted ${results.length} captions by ${offsetSeconds} seconds` };
};

/**
 * Get caption statistics for a video
 */
const getCaptionStats = async (videoId, userId) => {
  // Verify video ownership
  await verifyVideoOwnership(videoId, userId);

  const stats = await prisma.caption.aggregate({
    where: { videoId },
    _count: { id: true },
    _min: { startTime: true },
    _max: { endTime: true },
  });

  const languages = await prisma.caption.groupBy({
    by: ['language'],
    where: { videoId },
    _count: { id: true },
  });

  return {
    totalCaptions: stats._count.id,
    startTime: stats._min.startTime,
    endTime: stats._max.endTime,
    duration: stats._max.endTime ? stats._max.endTime - (stats._min.startTime || 0) : 0,
    languages: languages.map((l) => ({
      language: l.language,
      count: l._count.id,
    })),
  };
};

module.exports = {
  getCaptions,
  getCaptionById,
  createCaption,
  createCaptionsBulk,
  updateCaption,
  deleteCaption,
  deleteAllCaptions,
  updateCaptionsBulk,
  shiftCaptionTimes,
  getCaptionStats,
};