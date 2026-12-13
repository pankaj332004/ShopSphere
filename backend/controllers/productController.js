
const Product = require("../models/models.product");
const Category = require("../models/models.category");
const fs = require("fs");
const path = require("path");

const {
  successResponse,
  errorResponse
} = require("../utils/apiResponse");

// Helper: delete uploaded files
const deleteUploadedFiles = (files = []) => {
  files.forEach((file) => {
    const filePath = path.join(
      __dirname,
      "../uploads/products",
      file.filename
    );

    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (error) {
      console.error("Image cleanup error:", error);
    }
  });
};

// CREATE PRODUCT
const createProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      discountPrice,
      category,
      variants
    } = req.body;

    // Required field validation
    if (
      !name ||
      !description ||
      price === undefined ||
      !category ||
      !variants
    ) {
      deleteUploadedFiles(req.files);
      return errorResponse(res, 400, "All required fields must be provided");
    }

    const numericPrice = Number(price);

    if (price === "" || !Number.isFinite(numericPrice) || numericPrice < 0) {
    deleteUploadedFiles(req.files);
    return errorResponse(res, 400, "Price must be a valid non-negative number");
    }

    const numericDiscount =
    discountPrice === undefined || discountPrice === ""
        ? null
        : Number(discountPrice);

    if (
    numericDiscount !== null &&
    (!Number.isFinite(numericDiscount) ||
        numericDiscount < 0 ||
        numericDiscount >= numericPrice)
    ) {
    deleteUploadedFiles(req.files);
    return errorResponse(
        res,
        400,
        "Discount price must be valid and less than regular price"
    );
    }

    // Image validation
    if (!req.files || req.files.length === 0) {
      return errorResponse(res, 400, "At least one product image is required");
    }

    // Check category
    const categoryExists = await Category.findOne({
      _id: category,
      isActive: true
    });

    if (!categoryExists) {
      deleteUploadedFiles(req.files);
      return errorResponse(res, 400, "Invalid or inactive category");
    }

    // Parse variants
    let parsedVariants;

    try {
      parsedVariants =
        typeof variants === "string"
          ? JSON.parse(variants)
          : variants;
    } catch {
      deleteUploadedFiles(req.files);
      return errorResponse(res, 400, "Invalid variants format");
    }

    // Validate variants
    if (!Array.isArray(parsedVariants) || parsedVariants.length === 0) {
      deleteUploadedFiles(req.files);
      return errorResponse(res, 400, "At least one variant is required");
    }

    // Prepare image paths
    const images = req.files.map(
      file => `/uploads/products/${file.filename}`
    );

    // Create product
    const product = await Product.create({
      seller: req.user._id,
      name,
      description,
      price: numericPrice,
      discountPrice: numericDiscount,
      category,
      images,
      variants: parsedVariants
    });

    return successResponse(
      res,
      201,
      "Product created successfully",
      { product }
    );

  } catch (error) {
    deleteUploadedFiles(req.files);

    console.error("Create product error:", error);

    if (error.code === 11000) {
      return errorResponse(res, 409, "Duplicate product data");
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
      return errorResponse(res, 400, error.message);
    }

    return errorResponse(res, 500, "Failed to create product");
  }
};

// GET ALL PRODUCTS (with optional filters: search, category, minPrice, maxPrice, sort)
const getAllProducts = async (req, res) => {
  try {
    const { search, category, minPrice, maxPrice, sort } = req.query;
    const filter = { isActive: true };

    if (category) {
      filter.category = category;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ name: regex }, { description: regex }];
    }

    if (minPrice !== undefined && minPrice !== "") {
      const min = Number(minPrice);
      if (Number.isFinite(min)) {
        filter.price = { ...(filter.price || {}), $gte: min };
      }
    }

    if (maxPrice !== undefined && maxPrice !== "") {
      const max = Number(maxPrice);
      if (Number.isFinite(max)) {
        filter.price = { ...(filter.price || {}), $lte: max };
      }
    }

    let sortOption = { createdAt: -1 };
    if (sort === "price-asc") {
      sortOption = { price: 1 };
    } else if (sort === "price-desc") {
      sortOption = { price: -1 };
    }

    const products = await Product.find(filter)
      .populate("category", "name slug")
      .populate("seller", "username")
      .sort(sortOption);

    return successResponse(
      res,
      200,
      "Products fetched successfully",
      { products }
    );

  } catch (error) {
    console.error("Get products error:", error);
    return errorResponse(res, 500, "Failed to fetch products");
  }
};

// GET SELLER'S OWN PRODUCTS (or all for admin)
const getSellerProducts = async (req, res) => {
  try {
    const filter = { isActive: true };
    if (req.user.role !== "admin") {
      filter.seller = req.user._id;
    }

    const products = await Product.find(filter)
      .populate("category", "name slug")
      .populate("seller", "username email")
      .sort({ createdAt: -1 });

    return successResponse(
      res,
      200,
      "Seller products fetched successfully",
      { products }
    );
  } catch (error) {
    console.error("Get seller products error:", error);
    return errorResponse(res, 500, "Failed to fetch seller products");
  }
};

// GET PRODUCT BY ID
const getProductById = async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      isActive: true
    })
      .populate("category", "name slug")
      .populate("seller", "username");

    if (!product) {
      return errorResponse(res, 404, "Product not found");
    }

    return successResponse(
      res,
      200,
      "Product fetched successfully",
      { product }
    );

  } catch (error) {
    if (error.name === "CastError") {
      return errorResponse(res, 400, "Invalid product ID");
    }

    return errorResponse(res, 500, "Failed to fetch product");
  }
};

// UPDATE PRODUCT
const updateProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      discountPrice,
      category,
      variants
    } = req.body;

    const updates = {};

    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;

    if (price !== undefined) {
        const numericPrice = Number(price);

        if (price === "" || !Number.isFinite(numericPrice) || numericPrice < 0) {
        deleteUploadedFiles(req.files);
        return errorResponse(res, 400, "Please provide a valid price");
        }

        updates.price = numericPrice;
    }

    if (discountPrice !== undefined) {
        const numericDiscount =
            discountPrice === "" ? null : Number(discountPrice);

        if (
            numericDiscount !== null &&
            (!Number.isFinite(numericDiscount) || numericDiscount < 0)
        ) {
            deleteUploadedFiles(req.files);
            return errorResponse(res, 400, "Please provide a valid discount price");
        }

        updates.discountPrice = numericDiscount;
    }

    if (category !== undefined) {
      const categoryExists = await Category.findOne({
        _id: category,
        isActive: true
      });

      if (!categoryExists) {
        deleteUploadedFiles(req.files);
        return errorResponse(res, 400, "Invalid or inactive category");
      }

      updates.category = category;
    }

    if (variants !== undefined) {
      try {
        updates.variants =
          typeof variants === "string"
            ? JSON.parse(variants)
            : variants;
      } catch {
        deleteUploadedFiles(req.files);
        return errorResponse(res, 400, "Invalid variants format");
      }
    }

    if (
    updates.variants !== undefined &&
    (!Array.isArray(updates.variants) || updates.variants.length === 0)
    ) {
    deleteUploadedFiles(req.files);
    return errorResponse(res, 400, "At least one valid variant is required");
    }

    if (req.files && req.files.length > 0) {
      const newImages = req.files.map(
        file => `/uploads/products/${file.filename}`
      );

      updates.images = newImages;
    }

    if (Object.keys(updates).length === 0) {
      return errorResponse(res, 400, "No fields provided for update");
    }

    const existingProduct = await Product.findOne({
        _id: req.params.id,
        isActive: true
    });

    if (!existingProduct) {
        deleteUploadedFiles(req.files);
        return errorResponse(res, 404, "Product not found");
    }

    if (
      req.user.role !== "admin" &&
      !existingProduct.seller.equals(req.user._id)
    ) {
      deleteUploadedFiles(req.files);
      return errorResponse(res, 403, "Not authorized to update this product");
    }

    const finalPrice = updates.price ?? existingProduct.price;

    const finalDiscount =
        updates.discountPrice !== undefined
            ? updates.discountPrice
            : existingProduct.discountPrice;

    if (finalDiscount !== null && finalDiscount >= finalPrice) {
        deleteUploadedFiles(req.files);
        return errorResponse(
            res,
            400,
            "Discount price must be less than regular price"
        );
    }

    // const product = await Product.findOneAndUpdate(
    //     { _id: req.params.id, isActive: true },
    //     updates,
    //     { new: true, runValidators: true }
    // );
    // Update the existing document
    Object.assign(existingProduct, updates);

    // Run schema validation and save
    const product = await existingProduct.save();

    if (!product) {
      deleteUploadedFiles(req.files);
      return errorResponse(res, 404, "Product not found");
    }

    return successResponse(
      res,
      200,
      "Product updated successfully",
      { product }
    );

  } catch (error) {
    deleteUploadedFiles(req.files);

    console.error("Update product error:", error);

    if (error.name === "CastError" || error.name === "ValidationError") {
      return errorResponse(res, 400, error.message);
    }

    return errorResponse(res, 500, "Failed to update product");
  }
};

// DELETE PRODUCT (SOFT DELETE)
const deleteProduct = async (req, res) => {
  try {
    const existingProduct = await Product.findOne({
      _id: req.params.id,
      isActive: true
    });

    if (!existingProduct) {
      return errorResponse(res, 404, "Product not found");
    }

    if (
      req.user.role !== "admin" &&
      !existingProduct.seller.equals(req.user._id)
    ) {
      return errorResponse(res, 403, "Not authorized to delete this product");
    }

    existingProduct.isActive = false;
    const product = await existingProduct.save();

    return successResponse(
      res,
      200,
      "Product deleted successfully",
      { product }
    );

  } catch (error) {
    if (error.name === "CastError") {
      return errorResponse(res, 400, "Invalid product ID");
    }

    return errorResponse(res, 500, "Failed to delete product");
  }
};

module.exports = {
  createProduct,
  getAllProducts,
  getSellerProducts,
  getProductById,
  updateProduct,
  deleteProduct
};
