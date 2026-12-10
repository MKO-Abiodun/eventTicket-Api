

const router = require('express').Router();

const {
  register,
  login,
  getMe,
  updateMe
} = require('../controllers/authController');

const { protect } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { authLimiter } = require('../middlewares/rateLimiter');

const {
  registerSchema,
  loginSchema,
  updateProfileSchema
} = require('../validations/authSchemas');

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);

router.get('/me', protect, getMe);
router.patch('/me', protect, validate(updateProfileSchema), updateMe);

module.exports = router;
