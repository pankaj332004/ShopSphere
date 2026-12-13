// controllers/cartController.js
const cartService = require("../services/cartService");
const { successResponse } = require("../utils/apiResponse");

async function addToCart(req, res, next) {
  try {
    const cart = await cartService.addToCart(req.user._id, req.body);
    return successResponse(res, 200, "Item added to cart successfully", cart);
  } catch (error) {
    next(error);
  }
}

async function getCart(req, res, next) {
  try {
    const { isEmpty, cart } = await cartService.getCart(req.user._id);
    return successResponse(
      res,
      200,
      isEmpty ? "Cart is empty" : "Cart fetched successfully",
      cart
    );
  } catch (error) {
    next(error);
  }
}

async function updateCartItem(req, res, next) {
  try {
    const { removed, cart } = await cartService.updateCartItem(
      req.user._id,
      req.params.itemId,
      req.body
    );
    return successResponse(
      res,
      200,
      removed
        ? "Cart item removed successfully"
        : "Cart item updated successfully",
      cart
    );
  } catch (error) {
    next(error);
  }
}

async function removeCartItem(req, res, next) {
  try {
    const cart = await cartService.removeCartItem(
      req.user._id,
      req.params.itemId
    );
    return successResponse(res, 200, "Cart item deleted successfully", cart);
  } catch (error) {
    next(error);
  }
}

async function clearCart(req, res, next) {
  try {
    const { wasEmpty, cart } = await cartService.clearCart(req.user._id);
    return successResponse(
      res,
      200,
      wasEmpty ? "Cart is already empty" : "Cart cleared successfully",
      cart
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
