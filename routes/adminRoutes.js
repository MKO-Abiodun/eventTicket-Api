
const router = require('express').Router();

const { listUsers, changeRole } = require('../controllers/adminController');

const { protect, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validation.middleware');

const { changeRoleSchema } = require('../validations/authSchemas');

// Everything below is restricted to administrators
router.use(protect, authorize('administrator'));

// Admin routes
router.get('/users', listUsers);
router.patch('/users/:id/role', validate(changeRoleSchema), changeRole);

module.exports = router;
