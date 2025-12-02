const express = require('express');
const router = express.Router();
const videoController = require('../controllers/video.controller');
const captionRoutes = require('./caption.routes');
const transcriptionRoutes = require('./transcription.routes');
const { authenticate } = require('../middlewares/auth.middleware');
const { upload, handleMulterError } = require('../config/multer');
const {
  validateVideoId,
  validateVideoUpdate,
  validatePagination,
} = require('../middlewares/video.middleware');

router.use(authenticate);

// Storage usage (must be before /:id route)
router.get('/storage', videoController.getStorageUsage);

// Video CRUD operations
router.post('/', upload.single('video'), handleMulterError, videoController.uploadVideo);
router.get('/', validatePagination, videoController.getVideos);
router.get('/:id', validateVideoId, videoController.getVideo);
router.get('/:id/export', validateVideoId, videoController.exportVideo);
router.put('/:id', validateVideoId, validateVideoUpdate, videoController.updateVideo);
router.delete('/:id', validateVideoId, videoController.deleteVideo);

router.use('/:id/captions', (req, res, next) => {
  req.params.videoId = req.params.id;
  next();
}, captionRoutes);

router.use('/:id/transcribe', (req, res, next) => {
  req.params.videoId = req.params.id;
  next();
}, transcriptionRoutes);

module.exports = router;