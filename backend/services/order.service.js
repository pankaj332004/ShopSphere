// services/order.service.js
const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/models.order");
const Cart = require("../models/models.cart");
const Product = require("../models/models.product");
const AppError = require("../utils/AppError");

const ALLOWED_ORDER_STATUSES = [
  "PLACED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
];

const SELLER_ALLOWED_TRANSITIONS = {
  PLACED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const generateOrderNumber = () => {
  return `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
};

const generateCheckoutGroupId = () => {
  return `CHK-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
};

// Place one Order per seller from the logged-in user's cart inside a transaction
async function placeOrder(userId, { shippingAddress, paymentMethod = "COD" }) {
  if (
    !shippingAddress ||
    !shippingAddress.fullName ||
    !shippingAddress.phone ||
    !shippingAddress.address ||
    !shippingAddress.city ||
    !shippingAddress.state ||
    !shippingAddress.country ||
    !shippingAddress.postalCode
  ) {
    throw new AppError("Complete shipping address is required", 400);
  }

  if (
    typeof paymentMethod !== "string" ||
    !["COD", "ONLINE"].includes(paymentMethod)
  ) {
    throw new AppError(
      "Invalid payment method. Must be either 'COD' or 'ONLINE'",
      400
    );
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const cart = await Cart.findOne({ user: userId }).session(session);

    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
      throw new AppError("Your cart is empty", 400);
    }

    // Group items by sellerId
    const itemsBySeller = new Map();

    for (const item of cart.items) {
      const product = await Product.findOne({
        _id: item.product,
        isActive: true,
      }).session(session);

      if (!product) {
        throw new AppError(
          `Product not found for cart item with ID: ${item._id}`,
          404
        );
      }

      if (!product.seller) {
        throw new AppError(
          `Seller not assigned for product ${product.name}`,
          400
        );
      }

      const variant = product.variants.find(
        (v) =>
          v.size === item.size &&
          v.color.trim().toLowerCase() === item.color.trim().toLowerCase()
      );

      if (!variant) {
        throw new AppError(
          `Selected variant not found for product ${product.name} (Size: ${item.size}, Color: ${item.color})`,
          404
        );
      }

      if (item.quantity > variant.stock) {
        throw new AppError(
          `Insufficient stock for product ${product.name} (Size: ${item.size}, Color: ${item.color}). Available stock: ${variant.stock}`,
          400
        );
      }

      const itemPrice = product.discountPrice ?? product.price;
      const itemTotal = itemPrice * item.quantity;
      const sellerKey = product.seller.toString();

      if (!itemsBySeller.has(sellerKey)) {
        itemsBySeller.set(sellerKey, {
          seller: product.seller,
          items: [],
          totalAmount: 0,
        });
      }

      const sellerGroup = itemsBySeller.get(sellerKey);
      sellerGroup.items.push({
        product: product._id,
        name: product.name,
        image: product.images?.[0] || "",
        quantity: item.quantity,
        price: itemPrice,
        size: item.size,
        color: variant.color,
      });
      sellerGroup.totalAmount += itemTotal;
    }

    const safeShippingAddress = {
      fullName: shippingAddress.fullName.trim(),
      phone: shippingAddress.phone.trim(),
      address: shippingAddress.address.trim(),
      city: shippingAddress.city.trim(),
      state: shippingAddress.state.trim(),
      country: shippingAddress.country.trim(),
      postalCode: shippingAddress.postalCode.trim(),
    };

    const checkoutGroupId = generateCheckoutGroupId();
    const createdOrders = [];

    for (const [, sellerGroup] of itemsBySeller) {
      // Atomically decrement stock for each item in this seller's sub-order
      for (const item of sellerGroup.items) {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: item.product,
            isActive: true,
            variants: {
              $elemMatch: {
                size: item.size,
                color: item.color,
                stock: { $gte: item.quantity },
              },
            },
          },
          {
            $inc: {
              "variants.$.stock": -item.quantity,
            },
          },
          {
            returnDocument: "after",
            session,
          }
        );

        if (!updatedProduct) {
          throw new AppError(
            `Failed to update stock for product with ID: ${item.product}`,
            409
          );
        }
      }

      const order = new Order({
        user: userId,
        seller: sellerGroup.seller,
        checkoutGroupId,
        items: sellerGroup.items,
        shippingAddress: safeShippingAddress,
        totalAmount: sellerGroup.totalAmount,
        paymentMethod,
        paymentStatus: "PENDING",
        orderNumber: generateOrderNumber(),
      });

      await order.save({ session });
      createdOrders.push(order);
    }

    // Clear the user's cart once all seller sub-orders are created
    cart.items = [];
    await cart.save({ session });

    await session.commitTransaction();

    return {
      checkoutGroupId,
      orders: createdOrders,
    };
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

// Helper: restore stock for all items in a cancelled order
async function restoreOrderStock(order, session) {
  for (const item of order.items) {
    await Product.findOneAndUpdate(
      {
        _id: item.product,
        variants: {
          $elemMatch: {
            size: item.size,
            color: item.color,
          },
        },
      },
      {
        $inc: {
          "variants.$.stock": item.quantity,
        },
      },
      { session }
    );
  }
}

// Customer: get all orders for logged-in customer
async function getMyOrders(userId) {
  return Order.find({ user: userId })
    .populate("seller", "username email")
    .sort({ createdAt: -1 })
    .lean();
}

// Customer / Seller / Admin: get a single order by ID
async function getSingleOrder(userId, userRole, orderId) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID", 400);
  }

  const order = await Order.findById(orderId)
    .populate("user", "username email")
    .populate("seller", "username email")
    .lean();

  if (!order) {
    throw new AppError("Order not found", 404);
  }

  const isCustomerOwner = order.user?._id?.equals(userId);
  const isSellerOwner = order.seller?._id?.equals(userId);

  if (userRole !== "admin" && !isCustomerOwner && !isSellerOwner) {
    throw new AppError("You are not authorized to view this order", 403);
  }

  return order;
}

// Customer: cancel own PLACED order and restore stock
async function cancelOrder(userId, orderId) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID", 400);
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const order = await Order.findById(orderId).session(session);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (!order.user.equals(userId)) {
      throw new AppError("You are not authorized to cancel this order", 403);
    }

    if (order.status === "CANCELLED") {
      throw new AppError("Order is already cancelled", 400);
    }

    if (order.status !== "PLACED") {
      throw new AppError(
        `Cannot cancel order in ${order.status} status. Only PLACED orders can be cancelled`,
        400
      );
    }

    await restoreOrderStock(order, session);

    order.status = "CANCELLED";
    if (order.paymentStatus === "PAID") {
      order.paymentStatus = "REFUNDED";
    }

    await order.save({ session });
    await session.commitTransaction();

    return order;
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

// Seller: get orders containing the seller's items
async function getSellerOrders(sellerId, { page = 1, limit = 20, status }) {
  const safePage = Math.max(Number.parseInt(page, 10) || 1, 1);
  const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 20, 1), 100);
  const skip = (safePage - 1) * safeLimit;

  const filter = { seller: sellerId };
  if (status) {
    const normalizedStatus = String(status).trim().toUpperCase();
    if (!ALLOWED_ORDER_STATUSES.includes(normalizedStatus)) {
      throw new AppError(`Invalid order status filter: ${status}`, 400);
    }
    filter.status = normalizedStatus;
  }

  const [orders, totalOrders] = await Promise.all([
    Order.find(filter)
      .populate("user", "username email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: {
      page: safePage,
      limit: safeLimit,
      totalOrders,
      totalPages: Math.ceil(totalOrders / safeLimit),
    },
  };
}

// Seller: update status only for an order owned by this seller
async function updateOrderStatusBySeller(sellerId, orderId, nextStatus) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID", 400);
  }

  if (!nextStatus || typeof nextStatus !== "string") {
    throw new AppError("Order status is required", 400);
  }

  const normalizedStatus = nextStatus.trim().toUpperCase();
  if (!ALLOWED_ORDER_STATUSES.includes(normalizedStatus)) {
    throw new AppError(`Invalid order status: ${nextStatus}`, 400);
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const order = await Order.findById(orderId).session(session);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    if (!order.seller.equals(sellerId)) {
      throw new AppError("You are not authorized to update this order", 403);
    }

    const allowedNext = SELLER_ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(normalizedStatus)) {
      throw new AppError(
        `Cannot transition order from ${order.status} to ${normalizedStatus}`,
        400
      );
    }

    if (normalizedStatus === "CANCELLED") {
      if (order.paymentStatus === "PAID") {
        throw new AppError(
          "Cannot cancel a PAID order before processing a refund",
          400
        );
      }
      await restoreOrderStock(order, session);
    }

    order.status = normalizedStatus;
    if (normalizedStatus === "DELIVERED" && order.paymentMethod === "COD") {
      order.paymentStatus = "PAID";
    }

    await order.save({ session });
    await session.commitTransaction();

    return order;
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

// Admin: get all orders with optional status filter and pagination
async function getAllOrdersForAdmin({ page = 1, limit = 20, status } = {}) {
  const safePage = Math.max(Number.parseInt(page, 10) || 1, 1);
  const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 20, 1), 100);
  const skip = (safePage - 1) * safeLimit;

  const filter = {};
  if (status) {
    const normalizedStatus = String(status).trim().toUpperCase();
    if (!ALLOWED_ORDER_STATUSES.includes(normalizedStatus)) {
      throw new AppError(`Invalid order status filter: ${status}`, 400);
    }
    filter.status = normalizedStatus;
  }

  const [orders, totalOrders] = await Promise.all([
    Order.find(filter)
      .populate("user", "username email")
      .populate("seller", "username email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  return {
    orders,
    pagination: {
      page: safePage,
      limit: safeLimit,
      totalOrders,
      totalPages: Math.ceil(totalOrders / safeLimit),
    },
  };
}

// Admin: update any order status
async function updateOrderStatusByAdmin(orderId, nextStatus) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID", 400);
  }

  if (!nextStatus || typeof nextStatus !== "string") {
    throw new AppError("Order status is required", 400);
  }

  const normalizedStatus = nextStatus.trim().toUpperCase();
  if (!ALLOWED_ORDER_STATUSES.includes(normalizedStatus)) {
    throw new AppError(`Invalid order status: ${nextStatus}`, 400);
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const order = await Order.findById(orderId).session(session);
    if (!order) {
      throw new AppError("Order not found", 404);
    }

    const allowedNext = SELLER_ALLOWED_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(normalizedStatus)) {
      throw new AppError(
        `Cannot transition order from ${order.status} to ${normalizedStatus}`,
        400
      );
    }

    if (normalizedStatus === "CANCELLED") {
      await restoreOrderStock(order, session);
      if (order.paymentStatus === "PAID") {
        order.paymentStatus = "REFUNDED";
      }
    }

    order.status = normalizedStatus;
    if (normalizedStatus === "DELIVERED" && order.paymentMethod === "COD") {
      order.paymentStatus = "PAID";
    }

    await order.save({ session });
    await session.commitTransaction();

    return order;
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

module.exports = {
  ALLOWED_ORDER_STATUSES,
  SELLER_ALLOWED_TRANSITIONS,
  placeOrder,
  getMyOrders,
  getSingleOrder,
  cancelOrder,
  getSellerOrders,
  updateOrderStatusBySeller,
  getAllOrdersForAdmin,
  updateOrderStatusByAdmin,
};