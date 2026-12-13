// controllers/order.controller.js
const orderService = require("../services/order.service");
const { successResponse } = require("../utils/apiResponse");

async function placeOrder(req, res, next) {
  try {
    const order = await orderService.placeOrder(req.user._id, req.body);
    return successResponse(res, 201, "Order placed successfully", order);
  } catch (error) {
    next(error);
  }
}

async function getMyOrders(req, res, next) {
  try {
    const orders = await orderService.getMyOrders(req.user._id);
    return successResponse(res, 200, "Your orders fetched successfully", orders);
  } catch (error) {
    next(error);
  }
}

async function getSingleOrder(req, res, next) {
  try {
    const order = await orderService.getSingleOrder(
      req.user._id,
      req.user.role,
      req.params.id
    );
    return successResponse(res, 200, "Order details fetched successfully", order);
  } catch (error) {
    next(error);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const cancelledOrder = await orderService.cancelOrder(
      req.user._id,
      req.params.id
    );
    return successResponse(
      res,
      200,
      "Order cancelled successfully. Stock has been restored.",
      cancelledOrder
    );
  } catch (error) {
    next(error);
  }
}

async function getSellerOrders(req, res, next) {
  try {
    const result = await orderService.getSellerOrders(req.user._id, {
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
    });

    return res.status(200).json({
      success: true,
      message: "Seller orders fetched successfully",
      data: result.orders,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function updateSellerOrderStatus(req, res, next) {
  try {
    const updatedOrder = await orderService.updateOrderStatusBySeller(
      req.user._id,
      req.params.id,
      req.body.status
    );
    return successResponse(
      res,
      200,
      "Order status updated successfully",
      updatedOrder
    );
  } catch (error) {
    next(error);
  }
}

async function getAllOrdersAdmin(req, res, next) {
  try {
    const result = await orderService.getAllOrdersForAdmin({
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
    });

    return res.status(200).json({
      success: true,
      message: "All orders fetched successfully",
      data: result.orders,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function updateAdminOrderStatus(req, res, next) {
  try {
    const updatedOrder = await orderService.updateOrderStatusByAdmin(
      req.params.id,
      req.body.status
    );
    return successResponse(
      res,
      200,
      "Order status updated successfully",
      updatedOrder
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  placeOrder,
  getMyOrders,
  getSingleOrder,
  cancelOrder,
  getSellerOrders,
  updateSellerOrderStatus,
  getAllOrdersAdmin,
  updateAdminOrderStatus,
};