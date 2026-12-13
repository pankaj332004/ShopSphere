// services/cartService.js
const mongoose = require("mongoose");
const Cart = require("../models/models.cart");
const Product = require("../models/models.product");
const AppError = require("../utils/appError");

const PRODUCT_POPULATE_FIELDS =
  "name price discountPrice images variants isActive seller";

async function populateUserCart(cart) {
  return cart.populate("items.product", PRODUCT_POPULATE_FIELDS);
}

// Add item to cart
async function addToCart(userId, { productId, size, color, quantity = 1 }) {
  if (
    typeof size !== "string" ||
    typeof color !== "string" ||
    !size.trim() ||
    !color.trim()
  ) {
    throw new AppError("Valid size and color are required", 400);
  }

  if (!productId || !size || !color) {
    throw new AppError("Product ID, size, and color are required", 400);
  }

  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError("Quantity must be a positive integer", 400);
  }

  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError("Invalid product ID", 400);
  }

  const product = await Product.findOne({
    _id: productId,
    isActive: true,
  });

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const selectedSize = size.trim().toUpperCase();
  const selectedColor = color.trim().toLowerCase();

  const variant = product.variants.find(
    (v) =>
      v.size === selectedSize &&
      v.color.trim().toLowerCase() === selectedColor
  );

  if (!variant) {
    throw new AppError("Selected variant not found", 404);
  }

  let cart = await Cart.findOne({ user: userId });
  if (!cart) {
    cart = new Cart({
      user: userId,
      items: [],
    });
  }

  const existingItem = cart.items.find(
    (item) =>
      item.product.toString() === String(product._id) &&
      item.size === selectedSize &&
      item.color.trim().toLowerCase() === selectedColor
  );

  const newQuantity = existingItem ? existingItem.quantity + qty : qty;

  if (newQuantity > variant.stock) {
    throw new AppError(
      `Cannot add ${qty} items. Only ${variant.stock - (existingItem ? existingItem.quantity : 0)} left in stock`,
      400
    );
  }

  // Always derive price from the database product record
  const price = product.discountPrice ?? product.price;

  if (existingItem) {
    existingItem.quantity = newQuantity;
    existingItem.price = price;
  } else {
    cart.items.push({
      product: product._id,
      size: variant.size,
      color: variant.color,
      quantity: qty,
      price,
    });
  }

  await cart.save();
  await populateUserCart(cart);

  return cart;
}

// Get user cart
async function getCart(userId) {
  const cart = await Cart.findOne({ user: userId }).populate(
    "items.product",
    PRODUCT_POPULATE_FIELDS
  );

  if (!cart) {
    return {
      isEmpty: true,
      cart: {
        user: userId,
        items: [],
      },
    };
  }

  return {
    isEmpty: false,
    cart,
  };
}

// Update cart item quantity or remove item when quantity is 0
async function updateCartItem(userId, itemId, { quantity }) {
  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    throw new AppError("Invalid cart item ID", 400);
  }

  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 0) {
    throw new AppError("Quantity must be a non-negative integer", 400);
  }

  const cart = await Cart.findOne({ user: userId });
  if (!cart) {
    throw new AppError("Cart not found", 404);
  }

  const cartItem = cart.items.id(itemId);
  if (!cartItem) {
    throw new AppError("Cart item not found", 404);
  }

  if (qty === 0) {
    cart.items.pull({ _id: itemId });
    await cart.save();
    await populateUserCart(cart);

    return {
      removed: true,
      cart,
    };
  }

  const product = await Product.findOne({
    _id: cartItem.product,
    isActive: true,
  });

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const variant = product.variants.find(
    (v) =>
      v.size === cartItem.size &&
      v.color.trim().toLowerCase() === cartItem.color.trim().toLowerCase()
  );

  if (!variant) {
    throw new AppError("Selected variant not found", 404);
  }

  if (qty > variant.stock) {
    throw new AppError(
      `Cannot set quantity to ${qty}. Only ${variant.stock} left in stock`,
      400
    );
  }

  cartItem.quantity = qty;
  cartItem.price = product.discountPrice ?? product.price;

  await cart.save();
  await populateUserCart(cart);

  return {
    removed: false,
    cart,
  };
}

// Delete single item from cart
async function removeCartItem(userId, itemId) {
  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    throw new AppError("Invalid cart item ID", 400);
  }

  const cart = await Cart.findOne({ user: userId });
  if (!cart) {
    throw new AppError("Cart not found", 404);
  }

  const cartItem = cart.items.id(itemId);
  if (!cartItem) {
    throw new AppError("Cart item not found", 404);
  }

  cart.items.pull({ _id: itemId });
  await cart.save();
  await populateUserCart(cart);

  return cart;
}

// Clear all items in cart
async function clearCart(userId) {
  const cart = await Cart.findOne({ user: userId });

  if (!cart) {
    return {
      wasEmpty: true,
      cart: {
        user: userId,
        items: [],
      },
    };
  }

  cart.items = [];
  await cart.save();

  return {
    wasEmpty: false,
    cart,
  };
}

module.exports = {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
