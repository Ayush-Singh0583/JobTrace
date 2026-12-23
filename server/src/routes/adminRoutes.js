const express = require('express');
const requireAdmin = require('../middleware/requireAdmin');
const createAuthLimiter = require('../middleware/authLimiter');
const createAccountLimiter = require('../middleware/accountLimiter');
const createHumanCheck = require('../middleware/requireHumanCheck');
const createOtpController = require('../controllers/otpController');
const createPasswordController = require('../controllers/passwordController');
const { signAdminToken } = require('../utils/adminToken');
const Admin = require('../models/Admin');
const { adminLogin, adminMe } = require('../controllers/adminAuthController');
const sets = require('../controllers/adminSetController');
const setItems = require('../controllers/adminSetItemController');
const campus = require('../controllers/adminCampusDriveController');
const applicants = require('../controllers/applicantController');

const router = express.Router();
const otp = createOtpController(Admin, (req) => req.admin);
const password = createPasswordController(Admin, (req) => req.admin, signAdminToken);

// The same limits and the same puzzle as for students (see authRoutes.js). There is no admin register route,
// and an admin account is not changed or deleted here: that is done from the terminal.
router.post('/auth/login', createAuthLimiter(), createHumanCheck(), createAccountLimiter(), adminLogin);
router.post('/auth/reset-password', createAuthLimiter(), createHumanCheck(), password.resetPassword);
router.get('/auth/me', requireAdmin, adminMe);
router.post('/auth/otp/confirm', createAuthLimiter(), requireAdmin, otp.confirm);

const askPassword = [createAuthLimiter(), requireAdmin, createAccountLimiter()]; // a token AND the password again
router.post('/auth/otp/setup', askPassword, otp.setup);
router.post('/auth/otp/backup-codes', askPassword, otp.renewBackupCodes);
router.post('/auth/change-password', askPassword, password.changePassword);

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
router.get('/campus-drives/:id/applicants', applicants.getApplicants);
router.get('/campus-drives/:id/export', applicants.exportApplicants);
router.get('/campus-drives/:id/exports', applicants.getExportHistory);

router.get('/sets', sets.listSets);
router.post('/sets', sets.createSet);
router.get('/sets/:id', sets.getSet);
router.put('/sets/:id', sets.updateSet);
router.delete('/sets/:id', sets.deleteSet);
router.post('/sets/:id/items', setItems.addItem);
router.put('/sets/:id/items/:itemId', setItems.updateItem);
router.delete('/sets/:id/items/:itemId', setItems.deleteItem);
router.post('/sets/:id/publish', sets.publishSet);
router.post('/sets/:id/unpublish', sets.unpublishSet);
router.get('/sets/:id/stats', sets.getSetStats);

module.exports = router;
