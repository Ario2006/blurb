const express = require('express');
const router = express.Router();
const youtubeController = require('../controllers/youtube.controller');
const { authenticate } = require('../middlewares/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Get available transformation modes (must be before :id routes)
router.get('/modes', youtubeController.getModes);

// Validate YouTube URL
router.post('/validate', youtubeController.validateUrl);

// Add a YouTube video
router.post('/', youtubeController.addVideo);

// Get all YouTube videos for user
router.get('/', youtubeController.getVideos);

// Get single video with captions
router.get('/:id', youtubeController.getVideo);

// Transform/translate captions
router.post('/:id/transform', youtubeController.transformCaptions);

// Re-fetch transcript
router.post('/:id/refetch', youtubeController.refetchTranscript);

// Get video summary
router.get('/:id/summary', youtubeController.getSummary);

// Delete video
router.delete('/:id', youtubeController.deleteVideo);

module.exports = router;
