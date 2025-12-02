const express = require('express');
const router = express.Router({ mergeParams: true });
const transcriptionController = require('../controllers/transcription.controller');
const authMiddleware = require('../middlewares/auth.middleware');

// All routes require authentication
router.use(authMiddleware);

// POST /api/videos/:id/transcribe - Start transcription
router.post('/', transcriptionController.transcribe);

// GET /api/videos/:id/transcribe/status - Get transcription status
router.get('/status', transcriptionController.getStatus);

module.exports = router;