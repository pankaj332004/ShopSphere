
const Category = require("../models/models.category");

const {
    successResponse,
    errorResponse
} = require("../utils/apiResponse");

// 1. Create category
async function createCategory(req, res) {
    try {
        const { name, slug, description } = req.body;

        if (!name || !name.trim()) {
            return errorResponse(
                res,
                400,
                "Category name is required"
            );
        }

        const resolvedSlug = (slug && slug.trim()
            ? slug.trim()
            : name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
        ).toLowerCase();

        if (!resolvedSlug) {
            return errorResponse(res, 400, "Valid category slug is required");
        }

        const category = await Category.create({
            name: name.trim(),
            slug: resolvedSlug,
            description: description ? description.trim() : "",
            image: req.file ? `/uploads/categories/${req.file.filename}` : ""
        });

        return successResponse(
            res,
            201,
            "Category created successfully",
            category
        );

    } catch (error) {
        console.error("Create category error:", error);

        if (error.code === 11000) {
            return errorResponse(
                res,
                409,
                "Category name or slug already exists"
            );
        }

        if (error.name === "ValidationError") {
            return errorResponse(res, 400, error.message);
        }

        return errorResponse(res, 500, "Failed to create category");
    }
}

// 2. Get all active categories
async function getAllCategories(req, res) {
    try {
        const categories = await Category.find({
            isActive: true
        }).sort({ createdAt: -1 });

        return successResponse(
            res,
            200,
            "Categories fetched successfully",
            categories
        );

    } catch (error) {
        console.error("Get categories error:", error);

        return errorResponse(res, 500, "Failed to fetch categories");
    }
}

// 3. Get category by ID
async function getCategoryById(req, res) {
    try {
        const category = await Category.findById(req.params.id);

        if (!category || !category.isActive) {
            return errorResponse(res, 404, "Category not found");
        }

        return successResponse(
            res,
            200,
            "Category fetched successfully",
            category
        );

    } catch (error) {
        console.error("Get category error:", error);

        if (error.name === "CastError") {
            return errorResponse(res, 400, "Invalid category ID");
        }

        return errorResponse(res, 500, "Failed to fetch category");
    }
}

// 4. Update category
async function updateCategory(req, res) {
    try {
        const { name, slug, description, isActive } = req.body;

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
                return errorResponse(
                    res,
                    400,
                    "isActive must be a boolean"
                );
            }
        }

        if (req.file) {
            updates.image = `/uploads/categories/${req.file.filename}`;
        }

        if (Object.keys(updates).length === 0) {
            return errorResponse(
                res,
                400,
                "Please provide at least one field to update"
            );
        }

        const category = await Category.findOneAndUpdate(
            {
                _id: req.params.id,
                isActive: true
            },
            updates,
            {
                returnDocument: "after",
                runValidators: true
            }
        );

        if (!category) {
            return errorResponse(res, 404, "Category not found");
        }

        return successResponse(
            res,
            200,
            "Category updated successfully",
            category
        );

    } catch (error) {
        console.error("Update category error:", error);

        if (error.code === 11000) {
            return errorResponse(
                res,
                409,
                "Category name or slug already exists"
            );
        }

        if (error.name === "CastError") {
            return errorResponse(res, 400, "Invalid category ID");
        }

        if (error.name === "ValidationError") {
            return errorResponse(res, 400, error.message);
        }

        return errorResponse(res, 500, "Failed to update category");
    }
}

// 5. Delete category (soft delete)
async function deleteCategory(req, res) {
    try {
        const category = await Category.findOneAndUpdate(
            {
                _id: req.params.id,
                isActive: true
            },
            { isActive: false },
            { returnDocument: "after" }
        );

        if (!category) {
            return errorResponse(res, 404, "Category not found");
        }

        return successResponse(
            res,
            200,
            "Category deleted successfully",
            null
        );

    } catch (error) {
        console.error("Delete category error:", error);

        if (error.name === "CastError") {
            return errorResponse(res, 400, "Invalid category ID");
        }

        return errorResponse(res, 500, "Failed to delete category");
    }
}

module.exports = {
    createCategory,
    getAllCategories,
    getCategoryById,
    updateCategory,
    deleteCategory
};
