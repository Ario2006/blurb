const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const captionRoutes = require('./captionDirect.routes');
const youtubeRoutes = require('./youtube.routes');

router.use('/auth', authRoutes);
router.use('/captions', captionRoutes);
router.use('/youtube', youtubeRoutes);

module.exports = router;