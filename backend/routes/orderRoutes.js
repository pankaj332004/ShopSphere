const express = require("express");
const router = express.Router();

const {
  placeOrder,
  getMyOrders,
  getSingleOrder,
  cancelOrder,
  getSellerOrders,
  updateSellerOrderStatus,
  getAllOrdersAdmin,
  updateAdminOrderStatus,
} = require("../controllers/orderController");

const { protect } = require("../middleware/authMiddleware");
const { adminOnly, authorizeRoles } = require("../middleware/adminMiddleware");

// Customer routes
router.post("/", protect, placeOrder);
router.get("/my-orders", protect, getMyOrders);

// Seller routes (must be before /:id)
router.get(
  "/seller/orders",
  protect,
  authorizeRoles("seller", "admin"),
  getSellerOrders
);
router.put(
  "/seller/orders/:id/status",
  protect,
  authorizeRoles("seller", "admin"),
  updateSellerOrderStatus
);

// Admin routes (must be before /:id)
router.get("/admin/orders", protect, adminOnly, getAllOrdersAdmin);
router.put("/admin/orders/:id/status", protect, adminOnly, updateAdminOrderStatus);

// Single order & customer cancellation
router.get("/:id", protect, getSingleOrder);
router.put("/:id/cancel", protect, cancelOrder);

module.exports = router;