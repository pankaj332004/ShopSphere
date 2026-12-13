
const mongoose = require("mongoose");

// Individual size and color inventory
const variantSchema = new mongoose.Schema({
  size: {
    type: String,
    required: true,
    enum: ["XS", "S", "M", "L", "XL", "XXL"]
  },

  color: {
    type: String,
    required: true,
    trim: true
  },

  stock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },

  sku: {
    type: String,
    trim: true,
    uppercase: true
  }
}, { _id: true });

// Main product schema
const productSchema = new mongoose.Schema({
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 150
  },

  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000
  },

  price: {
    type: Number,
    required: true,
    min: 0
  },

  discountPrice: {
    type: Number,
    min: 0,
    default: null,
    validate: {
      validator: function(value) {
        return value === null || value < this.price;
      },
      message: "Discount price must be less than regular price"
    }
  },

  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Category",
    required: true
  },

  images: {
    type: [String],
    required: true,
    validate: [
      {
        validator: images => images.length >= 1,
        message: "At least one product image is required"
      },
      {
        validator: images => images.length <= 5,
        message: "Maximum 5 product images allowed"
      }
    ]
  },

  variants: {
    type: [variantSchema],
    validate: {
      validator: variants => variants.length > 0,
      message: "At least one product variant is required"
    }
  },

  isActive: {
    type: Boolean,
    default: true
  }

}, { timestamps: true });

// Prevent duplicate size-color combinations
productSchema.path("variants").validate(function(variants) {
  const combinations = variants.map(
    v => `${v.size}-${v.color.toLowerCase().trim()}`
  );

  return new Set(combinations).size === combinations.length;
}, "Duplicate size and color combinations are not allowed");

productSchema.index({ seller: 1, isActive: 1, createdAt: -1 });

module.exports = mongoose.model("Product", productSchema);
