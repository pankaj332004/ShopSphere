// services/productService.js
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const Product = require("../models/models.product");
const Category = require("../models/models.category");
const AppError = require("../utils/appError");

// Helper: delete uploaded files from /uploads/products
const deleteUploadedFiles = (files = []) => {
  if (!Array.isArray(files) || files.length === 0) return;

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

// Helper: verify caller is admin or product owner
function assertProductOwnership(product, user) {
  if (user.role === "admin") return;

  if (!product.seller || !product.seller.equals(user._id)) {
    throw new AppError("Not authorized to access or modify this product", 403);
  }
}

// CREATE PRODUCT
async function createProduct(user, payload, files = []) {
  const {
    name,
    description,
    price,
    discountPrice,
    category,
    variants,
  } = payload;

  if (
    !name ||
    !description ||
    price === undefined ||
    !category ||
    !variants
  ) {
    throw new AppError("All required fields must be provided", 400);
  }

  const numericPrice = Number(price);
  if (price === "" || !Number.isFinite(numericPrice) || numericPrice < 0) {
    throw new AppError("Price must be a valid non-negative number", 400);
  }

  const numericDiscount =
    discountPrice === undefined || discountPrice === "" || discountPrice === null
      ? null
      : Number(discountPrice);

  if (
    numericDiscount !== null &&
    (!Number.isFinite(numericDiscount) ||
      numericDiscount < 0 ||
      numericDiscount >= numericPrice)
  ) {
    throw new AppError(
      "Discount price must be valid and less than regular price",
      400
    );
  }

  if (!files || files.length === 0) {
    throw new AppError("At least one product image is required", 400);
  }

  if (!mongoose.Types.ObjectId.isValid(category)) {
    throw new AppError("Invalid or inactive category", 400);
  }

  const categoryExists = await Category.findOne({
    _id: category,
    isActive: true,
  });

  if (!categoryExists) {
    throw new AppError("Invalid or inactive category", 400);
  }

  let parsedVariants;
  try {
    parsedVariants =
      typeof variants === "string" ? JSON.parse(variants) : variants;
  } catch {
    throw new AppError("Invalid variants format", 400);
  }

  if (!Array.isArray(parsedVariants) || parsedVariants.length === 0) {
    throw new AppError("At least one variant is required", 400);
  }

  const images = files.map((file) => `/uploads/products/${file.filename}`);

  const product = await Product.create({
    seller: user._id,
    name,
    description,
    price: numericPrice,
    discountPrice: numericDiscount,
    category,
    images,
    variants: parsedVariants,
  });

  return product;
}

// GET ALL PRODUCTS (search, category, minPrice, maxPrice, sort)
async function getAllProducts({ search, category, minPrice, maxPrice, sort } = {}) {
  const filter = { isActive: true };

  if (category) {
    if (!mongoose.Types.ObjectId.isValid(category)) {
      throw new AppError("Invalid category ID", 400);
    }
    filter.category = category;
  }

  if (search && String(search).trim()) {
    const escaped = String(search)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ name: regex }, { description: regex }];
  }

  if (minPrice !== undefined && minPrice !== "") {
    const min = Number(minPrice);
    if (!Number.isFinite(min) || min < 0) {
      throw new AppError("minPrice must be a valid non-negative number", 400);
    }
    filter.price = { ...(filter.price || {}), $gte: min };
  }

  if (maxPrice !== undefined && maxPrice !== "") {
    const max = Number(maxPrice);
    if (!Number.isFinite(max) || max < 0) {
      throw new AppError("maxPrice must be a valid non-negative number", 400);
    }
    filter.price = { ...(filter.price || {}), $lte: max };
  }

  let sortOption = { createdAt: -1 };
  if (sort === "price-asc") {
    sortOption = { price: 1 };
  } else if (sort === "price-desc") {
    sortOption = { price: -1 };
  }

  return Product.find(filter)
    .populate("category", "name slug")
    .populate("seller", "username")
    .sort(sortOption);
}

// GET SELLER'S OWN PRODUCTS (or all for admin)
async function getSellerProducts(user) {
  const filter = { isActive: true };
  if (user.role !== "admin") {
    filter.seller = user._id;
  }

  return Product.find(filter)
    .populate("category", "name slug")
    .populate("seller", "username email")
    .sort({ createdAt: -1 });
}

// GET PRODUCT BY ID
async function getProductById(productId) {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError("Invalid product ID", 400);
  }

  const product = await Product.findOne({
    _id: productId,
    isActive: true,
  })
    .populate("category", "name slug")
    .populate("seller", "username");

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  return product;
}

// UPDATE PRODUCT
async function updateProduct(user, productId, payload, files = []) {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError("Invalid product ID", 400);
  }

  const {
    name,
    description,
    price,
    discountPrice,
    category,
    variants,
  } = payload;

  const updates = {};

  if (name !== undefined) updates.name = name;
  if (description !== undefined) updates.description = description;

  if (price !== undefined) {
    const numericPrice = Number(price);
    if (price === "" || !Number.isFinite(numericPrice) || numericPrice < 0) {
      throw new AppError("Please provide a valid price", 400);
    }
    updates.price = numericPrice;
  }

  if (discountPrice !== undefined) {
    const numericDiscount =
      discountPrice === "" || discountPrice === null
        ? null
        : Number(discountPrice);

    if (
      numericDiscount !== null &&
      (!Number.isFinite(numericDiscount) || numericDiscount < 0)
    ) {
      throw new AppError("Please provide a valid discount price", 400);
    }
    updates.discountPrice = numericDiscount;
  }

  if (category !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(category)) {
      throw new AppError("Invalid or inactive category", 400);
    }

    const categoryExists = await Category.findOne({
      _id: category,
      isActive: true,
    });

    if (!categoryExists) {
      throw new AppError("Invalid or inactive category", 400);
    }

    updates.category = category;
  }

  if (variants !== undefined) {
    try {
      updates.variants =
        typeof variants === "string" ? JSON.parse(variants) : variants;
    } catch {
      throw new AppError("Invalid variants format", 400);
    }

    if (!Array.isArray(updates.variants) || updates.variants.length === 0) {
      throw new AppError("At least one valid variant is required", 400);
    }
  }

  if (files && files.length > 0) {
    updates.images = files.map((file) => `/uploads/products/${file.filename}`);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError("No fields provided for update", 400);
  }

  const existingProduct = await Product.findOne({
    _id: productId,
    isActive: true,
  });

  if (!existingProduct) {
    throw new AppError("Product not found", 404);
  }

  assertProductOwnership(existingProduct, user);

  const finalPrice = updates.price ?? existingProduct.price;
  const finalDiscount =
    updates.discountPrice !== undefined
      ? updates.discountPrice
      : existingProduct.discountPrice;

  if (finalDiscount !== null && finalDiscount >= finalPrice) {
    throw new AppError(
      "Discount price must be less than regular price",
      400
    );
  }

  Object.assign(existingProduct, updates);
  return existingProduct.save();
}

// DELETE PRODUCT (SOFT DELETE)
async function deleteProduct(user, productId) {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError("Invalid product ID", 400);
  }

  const existingProduct = await Product.findOne({
    _id: productId,
    isActive: true,
  });

  if (!existingProduct) {
    throw new AppError("Product not found", 404);
  }

  assertProductOwnership(existingProduct, user);

  existingProduct.isActive = false;
  return existingProduct.save();
}

module.exports = {
  deleteUploadedFiles,
  createProduct,
  getAllProducts,
  getSellerProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};