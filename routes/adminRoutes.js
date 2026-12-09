const router = require('express').Router();
const { listUsers, changeRole } = require('../controllers/adminController');
const { protect, authorize } = require('../../eventTicket-Api/middelwares/auth');
const validate = require('../../eventTicket-Api/middelwares/validate');
const { changeRoleSchema } = require('../validations/authSchemas');

router.use(protect, authorize('administrator')); // everything below is admin-only

router.get('/users', listUsers);
router.patch('/users/:id/role', validate(changeRoleSchema), changeRole);

module.exports = router;
