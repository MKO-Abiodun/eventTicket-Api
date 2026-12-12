
const router = require("express").Router();

const {
  listUsers,
  changeRole
} = require("../controllers/adminController");

const {
  protect,
  authorize
} = require("../middlewares/auth");

const validate = require("../middlewares/validate");

const {
  changeRoleSchema
} = require("../validations/authSchemas");

// Everything below is restricted to administrators
router.use(protect, authorize("administrator"));

// Retrieve all users
router.get("/users", listUsers);

// Change a user's role
router.patch(
  "/users/:id/role",
  validate(changeRoleSchema),
  changeRole
);

module.exports = router;
