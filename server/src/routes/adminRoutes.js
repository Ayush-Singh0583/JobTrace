const express = require('express');
const requireAdmin = require('../middleware/requireAdmin');
const createAuthLimiter = require('../middleware/authLimiter');
const { adminLogin, adminMe } = require('../controllers/adminAuthController');
const sets = require('../controllers/adminSetController');

const router = express.Router();

// Admin login has the same try limit as user login. There is no admin register route.
router.post('/auth/login', createAuthLimiter(), adminLogin);
router.get('/auth/me', requireAdmin, adminMe);

// Everything below needs an ADMIN token. (A user token gets 401 here.)
router.use(requireAdmin);

router.get('/overview', sets.getOverview);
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
