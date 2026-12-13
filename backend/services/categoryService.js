// services/categoryService.js
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const Category = require("../models/models.category");
const AppError = require("../utils/appError");

// Helper: remove uploaded category image if request fails
const deleteUploadedFile = (file) => {
  if (!file || !file.filename) return;

  const filePath = path.join(
    __dirname,
    "../uploads/categories",
    file.filename
  );

  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (error) {
    console.error("Category image cleanup error:", error);
  }
};

// 1. Create category
async function createCategory(payload, file = null) {
  const { name, slug, description } = payload;

  if (!name || !String(name).trim()) {
    throw new AppError("Category name is required", 400);
  }

  const trimmedName = String(name).trim();
  const resolvedSlug = (
    slug && String(slug).trim()
      ? String(slug).trim()
      : trimmedName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
  ).toLowerCase();

  if (!resolvedSlug) {
    throw new AppError("Valid category slug is required", 400);
  }

  return Category.create({
    name: trimmedName,
    slug: resolvedSlug,
    description: description ? String(description).trim() : "",
    image: file ? `/uploads/categories/${file.filename}` : "",
  });
}

// 2. Get all active categories
async function getAllCategories() {
  return Category.find({ isActive: true }).sort({ createdAt: -1 });
}

// 3. Get category by ID
async function getCategoryById(categoryId) {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new AppError("Invalid category ID", 400);
  }

  const category = await Category.findById(categoryId);
  if (!category || !category.isActive) {
    throw new AppError("Category not found", 404);
  }

  return category;
}

// 4. Update category
async function updateCategory(categoryId, payload, file = null) {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new AppError("Invalid category ID", 400);
  }

  const { name, slug, description, isActive } = payload;
  const updates = {};

  if (name !== undefined) updates.name = name;
  if (slug !== undefined) updates.slug = slug;
  if (description !== undefined) updates.description = description;

  if (isActive !== undefined) {
    if (typeof isActive === "boolean") {
      updates.isActive = isActive;
    } else if (isActive === "true" || isActive === "false") {
      updates.isActive = isActive === "true";
    } else {
      throw new AppError("isActive must be a boolean", 400);
    }
  }

  if (file) {
    updates.image = `/uploads/categories/${file.filename}`;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError("Please provide at least one field to update", 400);
  }

  const category = await Category.findOneAndUpdate(
    {
      _id: categoryId,
      isActive: true,
    },
    updates,
    {
      returnDocument: "after",
      runValidators: true,
    }
  );

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return category;
}

// 5. Delete category (soft delete)
async function deleteCategory(categoryId) {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new AppError("Invalid category ID", 400);
  }

  const category = await Category.findOneAndUpdate(
    {
      _id: categoryId,
      isActive: true,
    },
    { isActive: false },
    { returnDocument: "after" }
  );

  if (!category) {
    throw new AppError("Category not found", 404);
  }

  return category;
}

module.exports = {
  deleteUploadedFile,
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
};
