const express = require('express');
const router = express.Router();
const captionController = require('../controllers/caption.controller');
const { authenticate } = require('../middlewares/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Routes for /api/captions/:captionId
router.get('/:captionId', captionController.getCaption);
router.put('/:captionId', captionController.updateCaption);
router.delete('/:captionId', captionController.deleteCaption);

module.exports = router;