/**
 * Build pagination options for Prisma queries
 * Supports both cursor-based and offset-based pagination
 */
const buildPaginationOptions = (query) => {
  const { page, limit, cursor } = query;
  
  // Cursor-based pagination (preferred for large datasets)
  if (cursor) {
    return {
      take: parseInt(limit) || 10,
      skip: 1, // Skip the cursor itself
      cursor: { id: cursor },
    };
  }
  
  // Offset-based pagination
  const pageNum = parseInt(page) || 1;
  const limitNum = parseInt(limit) || 10;
  const skip = (pageNum - 1) * limitNum;
  
  return {
    take: limitNum,
    skip,
  };
};

/**
 * Build sorting options for Prisma queries
 */
const buildSortingOptions = (query, allowedFields = ['createdAt']) => {
  const { sortBy, sortOrder } = query;
  
  if (sortBy && allowedFields.includes(sortBy)) {
    return {
      orderBy: {
        [sortBy]: sortOrder === 'asc' ? 'asc' : 'desc',
      },
    };
  }
  
  // Default sorting
  return {
    orderBy: {
      createdAt: 'desc',
    },
  };
};

/**
 * Build filter options for Prisma queries
 */
const buildFilterOptions = (query, filterConfig = {}) => {
  const where = {};
  
  Object.keys(filterConfig).forEach((key) => {
    if (query[key] !== undefined && query[key] !== '') {
      const config = filterConfig[key];
      
      switch (config.type) {
        case 'contains':
          where[config.field || key] = {
            contains: query[key],
            mode: 'insensitive',
          };
          break;
        case 'equals':
          where[config.field || key] = query[key];
          break;
        case 'dateRange':
          if (query[`${key}From`] || query[`${key}To`]) {
            where[config.field || key] = {};
            if (query[`${key}From`]) {
              where[config.field || key].gte = new Date(query[`${key}From`]);
            }
            if (query[`${key}To`]) {
              where[config.field || key].lte = new Date(query[`${key}To`]);
            }
          }
          break;
        default:
          where[config.field || key] = query[key];
      }
    }
  });
  
  return where;
};

/**
 * Create pagination metadata for response
 */
const createPaginationMeta = (total, query) => {
  const page = parseInt(query.page) || 1;
  const limit = parseInt(query.limit) || 10;
  const totalPages = Math.ceil(total / limit);
  
  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};

module.exports = {
  buildPaginationOptions,
  buildSortingOptions,
  buildFilterOptions,
  createPaginationMeta,
};