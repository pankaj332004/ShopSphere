// routes/userRoutes.js
const express = require("express");
const router = express.Router();

const {
  getMe,
  updateMe,
  changePassword,
} = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");

router.get("/me", protect, getMe);
router.patch("/me", protect, updateMe);
router.patch("/change-password", protect, changePassword);

module.exports = router;