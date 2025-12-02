const express = require('express');
const router = express.Router({ mergeParams: true });
const captionController = require('../controllers/caption.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { validateVideoId } = require('../middlewares/video.middleware');
const {
  validateCaptionCreate,
  validateCaptionUpdate,
  validateCaptionsBulkCreate,
  validateCaptionsBulkUpdate,
  validateShiftTimes,
  validateCaptionId,
} = require('../middlewares/caption.middleware');

// All routes require authentication
router.use(authenticate);

// Routes for /api/videos/:videoId/captions
router.get('/', validateVideoId, captionController.getCaptions);
router.post('/', validateVideoId, validateCaptionCreate, captionController.createCaption);
router.delete('/', validateVideoId, captionController.deleteAllCaptions);

// Bulk operations
router.post('/bulk', validateVideoId, validateCaptionsBulkCreate, captionController.createCaptionsBulk);
router.put('/bulk', validateVideoId, validateCaptionsBulkUpdate, captionController.updateCaptionsBulk);

// Utility operations
router.post('/shift', validateVideoId, validateShiftTimes, captionController.shiftCaptionTimes);
router.get('/stats', validateVideoId, captionController.getCaptionStats);

module.exports = router;