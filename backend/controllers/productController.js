// controllers/productController.js
const productService = require("../services/product.service");
const { successResponse } = require("../utils/apiResponse");

const createProduct = async (req, res, next) => {
  try {
    const product = await productService.createProduct(
      req.user,
      req.body,
      req.files || []
    );

    return successResponse(res, 201, "Product created successfully", {
      product,
    });
  } catch (error) {
    productService.deleteUploadedFiles(req.files);
    next(error);
  }
};

const getAllProducts = async (req, res, next) => {
  try {
    const products = await productService.getAllProducts(req.query);

    return successResponse(res, 200, "Products fetched successfully", {
      products,
    });
  } catch (error) {
    next(error);
  }
};

const getSellerProducts = async (req, res, next) => {
  try {
    const products = await productService.getSellerProducts(req.user);

    return successResponse(res, 200, "Seller products fetched successfully", {
      products,
    });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (req, res, next) => {
  try {
    const product = await productService.getProductById(req.params.id);

    return successResponse(res, 200, "Product fetched successfully", {
      product,
    });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (req, res, next) => {
  try {
    const product = await productService.updateProduct(
      req.user,
      req.params.id,
      req.body,
      req.files || []
    );

    return successResponse(res, 200, "Product updated successfully", {
      product,
    });
  } catch (error) {
    productService.deleteUploadedFiles(req.files);
    next(error);
  }
};

const deleteProduct = async (req, res, next) => {
  try {
    const product = await productService.deleteProduct(req.user, req.params.id);

    return successResponse(res, 200, "Product deleted successfully", {
      product,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createProduct,
  getAllProducts,
  getSellerProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};