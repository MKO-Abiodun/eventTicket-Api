const router = require('express').Router();
const { register, login, getMe, updateMe } = require('../controllers/authController');
const { protect } = require('../../eventTicket-Api/middlewares/auth');
const validate = require('../../eventTicket-Api/middlewares/validate');
const { authLimiter } = require('../../eventTicket-Api/middlewares/rateLimiter');
const { registerSchema, loginSchema, updateProfileSchema } = require('../validations/authSchemas');

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.get('/me', protect, getMe);
router.patch('/me', protect, validate(updateProfileSchema), updateMe);

module.exports = router;
