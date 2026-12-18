const express = require('express');
const { getDrivePrep } = require('../controllers/prepController');

const router = express.Router();

// Mounted under /api/drives in app.js, so the full URL is GET /api/drives/:id/prep.
// It has its own file so driveRoutes.js does not need to know about problems.
router.get('/:id/prep', getDrivePrep);

module.exports = router;
