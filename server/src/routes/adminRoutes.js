const express = require('express');
const requireAdmin = require('../middleware/requireAdmin');
const createAuthLimiter = require('../middleware/authLimiter');
const { adminLogin, adminMe } = require('../controllers/adminAuthController');
const sets = require('../controllers/adminSetController');
const campus = require('../controllers/adminCampusDriveController');

const router = express.Router();

// Admin login has the same try limit as user login. There is no admin register route.
router.post('/auth/login', createAuthLimiter(), adminLogin);
router.get('/auth/me', requireAdmin, adminMe);

// Everything below needs an ADMIN token. (A user token gets 401 here.)
router.use(requireAdmin);

router.get('/overview', campus.getOverview);

router.get('/campus-drives', campus.listCampusDrives);
router.post('/campus-drives', campus.createCampusDrive);
router.get('/campus-drives/:id', campus.getCampusDrive);
router.put('/campus-drives/:id', campus.updateCampusDrive);
router.delete('/campus-drives/:id', campus.deleteCampusDrive);
router.post('/campus-drives/:id/publish', campus.publishCampusDrive);
router.post('/campus-drives/:id/close', campus.closeCampusDrive);
router.post('/campus-drives/:id/cancel', campus.cancelCampusDrive);
router.post('/campus-drives/:id/archive', campus.archiveCampusDrive);
router.get('/campus-drives/:id/stats', campus.getCampusDriveStats);
router.get('/campus-drives/:id/applicants', campus.getApplicants);
router.get('/campus-drives/:id/export', campus.exportApplicants);
router.get('/campus-drives/:id/exports', campus.getExportHistory);

router.get('/sets', sets.listSets);
router.post('/sets', sets.createSet);
router.get('/sets/:id', sets.getSet);
router.put('/sets/:id', sets.updateSet);
router.delete('/sets/:id', sets.deleteSet);
router.post('/sets/:id/items', sets.addItem);
router.put('/sets/:id/items/:itemId', sets.updateItem);
router.delete('/sets/:id/items/:itemId', sets.deleteItem);
router.post('/sets/:id/publish', sets.publishSet);
router.post('/sets/:id/unpublish', sets.unpublishSet);
router.get('/sets/:id/stats', sets.getSetStats);

module.exports = router;
