
const express = require("express");
const router = express.Router();

const {
  createProduct,
  getAllProducts,
  getSellerProducts,
  getProductById,
  updateProduct,
  deleteProduct
} = require("../controllers/productController");

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/adminMiddleware");
const uploadProducts = require("../middleware/productUploadMiddleware");

// Seller / Admin management route (must be before /:id)
router.get(
  "/seller/mine",
  protect,
  authorizeRoles("seller", "admin"),
  getSellerProducts
);

// Public routes
router.get("/", getAllProducts);
router.get("/:id", getProductById);

// Seller & Admin routes
router.post(
  "/",
  protect,
  authorizeRoles("seller", "admin"),
  uploadProducts.array("images", 5),
  createProduct
);

router.put(
  "/:id",
  protect,
  authorizeRoles("seller", "admin"),
  uploadProducts.array("images", 5),
  updateProduct
);

router.delete(
  "/:id",
  protect,
  authorizeRoles("seller", "admin"),
  deleteProduct
);

module.exports = router;
