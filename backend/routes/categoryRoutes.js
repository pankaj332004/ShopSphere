const express = require("express");

const router = express.Router();

const upload = require("../middleware/uploadMiddleware");

const {
    createCategory,
    getAllCategories,
    getCategoryById,
    updateCategory,
    deleteCategory
} = require("../controllers/categoryController");

const { protect } = require("../middleware/authMiddleware");
const { adminOnly } = require("../middleware/adminMiddleware");

// public routes
router.get("/", getAllCategories);
router.get("/:id", getCategoryById);

// protected routes (admin only)
router.post("/", protect, adminOnly, upload.single("image"), createCategory);
router.put("/:id", protect, adminOnly, upload.single("image"), updateCategory);
router.delete("/:id", protect, adminOnly, deleteCategory);

module.exports = router;