const express = require('express');
const router = express.Router();
const videoController = require('../controllers/video.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { upload, handleMulterError } = require('../config/multer');
const {
  validateVideoId,
  validateVideoUpdate,
  validatePagination,
} = require('../middlewares/video.middleware');

// All routes require authentication
router.use(authenticate);

// Storage usage (must be before /:id route)
router.get('/storage', videoController.getStorageUsage);

// Video CRUD operations
router.post('/', upload.single('video'), handleMulterError, videoController.uploadVideo);
router.get('/', validatePagination, videoController.getVideos);
router.get('/:id', validateVideoId, videoController.getVideo);
router.put('/:id', validateVideoId, validateVideoUpdate, videoController.updateVideo);
router.delete('/:id', validateVideoId, videoController.deleteVideo);

module.exports = router;