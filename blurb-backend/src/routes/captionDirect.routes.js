const express = require('express');
const router = express.Router();
const captionController = require('../controllers/caption.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const {
  validateCaptionUpdate,
  validateCaptionId,
} = require('../middlewares/caption.middleware');

// All routes require authentication
router.use(authenticate);

// Routes for /api/captions/:captionId
router.get('/:captionId', validateCaptionId, captionController.getCaption);
router.put('/:captionId', validateCaptionId, validateCaptionUpdate, captionController.updateCaption);
router.delete('/:captionId', validateCaptionId, captionController.deleteCaption);

module.exports = router;