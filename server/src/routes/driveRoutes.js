const express = require('express');
const {
  getDrives,
  getUpcomingDrives,
  getDriveById,
  createDrive,
  updateDrive,
  updateDriveStage,
  deleteDrive,
} = require('../controllers/driveController');

const router = express.Router();

router.get('/', getDrives);
// "/upcoming" must come BEFORE "/:id". Otherwise Express would treat the word "upcoming" as an id.
router.get('/upcoming', getUpcomingDrives);
router.get('/:id', getDriveById);
router.post('/', createDrive);
router.put('/:id', updateDrive);
router.patch('/:id/stage', updateDriveStage);
router.delete('/:id', deleteDrive);

module.exports = router;
