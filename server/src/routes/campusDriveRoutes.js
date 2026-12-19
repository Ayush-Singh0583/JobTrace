const express = require('express');
const { listCampusDrives, trackCampusDrive } = require('../controllers/campusDriveController');

const router = express.Router();

router.get('/', listCampusDrives);
router.post('/:id/track', trackCampusDrive);

module.exports = router;
