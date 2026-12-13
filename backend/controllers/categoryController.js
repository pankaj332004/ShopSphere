// controllers/categoryController.js
const categoryService = require("../services/categoryService");
const { successResponse } = require("../utils/apiResponse");

// 1. Create category
async function createCategory(req, res, next) {
  try {
    const category = await categoryService.createCategory(req.body, req.file);
    return successResponse(
      res,
      201,
      "Category created successfully",
      category
    );
  } catch (error) {
    categoryService.deleteUploadedFile(req.file);
    next(error);
  }
}

// 2. Get all active categories
async function getAllCategories(req, res, next) {
  try {
    const categories = await categoryService.getAllCategories();
    return successResponse(
      res,
      200,
      "Categories fetched successfully",
      categories
    );
  } catch (error) {
    next(error);
  }
}

// 3. Get category by ID
async function getCategoryById(req, res, next) {
  try {
    const category = await categoryService.getCategoryById(req.params.id);
    return successResponse(
      res,
      200,
      "Category fetched successfully",
      category
    );
  } catch (error) {
    next(error);
  }
}

// 4. Update category
async function updateCategory(req, res, next) {
  try {
    const category = await categoryService.updateCategory(
      req.params.id,
      req.body,
      req.file
    );
    return successResponse(
      res,
      200,
      "Category updated successfully",
      category
    );
  } catch (error) {
    categoryService.deleteUploadedFile(req.file);
    next(error);
  }
}

// 5. Delete category (soft delete)
async function deleteCategory(req, res, next) {
  try {
    await categoryService.deleteCategory(req.params.id);
    return successResponse(
      res,
      200,
      "Category deleted successfully",
      null
    );
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
};
