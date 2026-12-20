const express = require('express');
const {
  listCampusDrives,
  trackCampusDrive,
  applyToCampusDrive,
  withdrawFromCampusDrive,
} = require('../controllers/campusDriveController');

const router = express.Router();

router.get('/', listCampusDrives);
router.post('/:id/track', trackCampusDrive);
router.post('/:id/apply', applyToCampusDrive);
router.post('/:id/withdraw', withdrawFromCampusDrive);

module.exports = router;
