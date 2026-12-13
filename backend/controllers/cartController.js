const mongoose = require("mongoose");
const Cart = require("../models/models.cart");
const Product = require("../models/models.product");
const {
    successResponse,
    errorResponse
} = require("../utils/apiResponse");

const PRODUCT_POPULATE_FIELDS = "name price discountPrice images variants isActive seller";

async function populateUserCart(cart) {
    return cart.populate("items.product", PRODUCT_POPULATE_FIELDS);
}

// Add item to cart
async function addToCart(req, res) {
    try {
        const { productId, size, color, quantity = 1 } = req.body;

        if (
            typeof size !== "string" ||
            typeof color !== "string" ||
            !size.trim() ||
            !color.trim()
        ) {
            return errorResponse(
                res,
                400,
                "Valid size and color are required"
            );
        }

        // Validate required fields
        if(!productId || !size || !color) {
            return errorResponse(
                res,
                400,
                "Product ID, size, and color are required"
            );
        }

        // Validate quantity
        const qty = Number(quantity);

        if(!Number.isInteger(qty) || qty < 1) {
            return errorResponse(
                res,
                400,
                "Quantity must be a positive integer"
            );
        }

        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return errorResponse(res, 400, "Invalid product ID");
        }

        // find product 
        const product = await Product.findOne({
            _id: productId,
            isActive: true
        });

        if(!product) {
            return errorResponse(
                res,
                404,
                "Product not found"
            )
        }

        // find selected variants
        const selectedSize = size.trim().toUpperCase();
        const selectedColor = color.trim().toLowerCase();

        const variant = product.variants.find(
            v => 
                v.size === selectedSize && 
                v.color.trim().toLowerCase() === selectedColor);
        if(!variant) {
            return errorResponse(
                res,
                404,
                "Selected variant not found"
            );
        }

        // find or create cart for user
        let cart = await Cart.findOne({ user: req.user._id });

        if(!cart) {
            cart = new Cart({
                user: req.user._id,
                items: []
            });
        }

        //6 Check if the item already exists in the cart
        const existingItem = cart.items.find(
            item => 
                item.product.toString() === String(product._id) &&
                item.size === selectedSize &&
                item.color.trim().toLowerCase() === selectedColor
        );

        const newQuantity = existingItem ? existingItem.quantity + qty : qty;

        if(newQuantity > variant.stock) {
            return errorResponse(
                res,
                400,
                `Cannot add ${qty} items. Only ${variant.stock - (existingItem ? existingItem.quantity : 0)} left in stock`
            );
        }

        // 8. get the price from database never from variant
        const price = product.discountPrice ?? product.price;

        if(existingItem) {
            existingItem.quantity = newQuantity;
            existingItem.price = price;
        } else {
            cart.items.push({
                product: product._id,
                size: variant.size,
                color: variant.color,
                quantity: qty,
                price
            });
        }

        // 9. Save the cart
        await cart.save();
        await populateUserCart(cart);

        return successResponse(
            res,
            200,
            "Item added to cart successfully",
            cart
        );

    } catch (error) {
        console.error("Add to cart error:", error);
        if(error.name === "CastError") {
            return errorResponse(res, 400, "Invalid product or variant ID");
        }
        return errorResponse(res, 500, "Failed to add item to cart");
    }
};

// get user cart
async function getCart(req,res){
    try{
        const cart = await Cart.findOne({
            user: req.user._id
        }).populate(
            "items.product", 
            PRODUCT_POPULATE_FIELDS
        );

        // if no cart found, return empty cart
        if(!cart){
            return successResponse(
                res,
                200,
                "Cart is empty",
                { 
                    user: req.user._id,
                    items: [] 
                }
            );
        }

        return successResponse(
            res,
            200,
            "Cart fetched successfully",
            cart
        );
    }
    catch(error){
        console.error("Get cart error:", error);

        return errorResponse(
            res, 
            500, 
            "Failed to fetch cart"
        );
    }
}

// update cart item quantity or remove item
async function updateCartItem(req, res) {
    // Implementation for updating cart item quantity or removing it
    try {
        const { quantity } = req.body;
        const { itemId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(itemId)) {
            return errorResponse(res, 400, "Invalid cart item ID");
        }

        // validate quantity

        const qty = Number(quantity);

        if (!Number.isInteger(qty) || qty < 0) {
            return errorResponse(
                res,
                400,
                "Quantity must be a non-negative integer"
            );
        }

        // find the user's cart
        const cart = await Cart.findOne({
            user: req.user._id 
        });

        if (!cart) {
            return errorResponse(res, 404, "Cart not found");
        }

        // find the item in the cart
        const cartItem = cart.items.id(itemId);

        if (!cartItem) {
            return errorResponse(res, 404, "Cart item not found");
        }

        // remove item when quantity is 0
        if (qty === 0) {
            cart.items.pull({ _id: itemId });
            await cart.save();
            await populateUserCart(cart);

            return successResponse(
                res,
                200,
                "Cart item removed successfully",
                cart
            );
        }

        const product = await Product.findOne({
            _id: cartItem.product,
            isActive: true
        });

        if(!product) {
            return errorResponse(res, 404, "Product not found");
        }

        // find selected variant
        const variant = product.variants.find(
            v => 
                v.size === cartItem.size && 
                v.color.trim().toLowerCase() === cartItem.color.trim().toLowerCase()
        );

        if(!variant) {
            return errorResponse(
                res,
                404,
                "Selected variant not found"
            );
        }

        // check stock availability
        if(qty > variant.stock) {
            return errorResponse(
                res,
                400,
                `Cannot set quantity to ${qty}. Only ${variant.stock} left in stock`
            );
        }

        // update quantity and sync current price
        cartItem.quantity = qty;
        cartItem.price = product.discountPrice ?? product.price;

        await cart.save();
        await populateUserCart(cart);

        return successResponse(
            res,
            200,
            "Cart item updated successfully",
            cart
        );
    } catch (error) {
        console.error("Update cart item error:", error);
        if (error.name === "CastError") {
            return errorResponse(res, 400, "Invalid cart item ID");
        }

        return errorResponse(res, 500, "Failed to update cart item");
    }
}

// delete cart item
async function removeCartItem(req, res) {
    try {
        const { itemId } = req.params;

        // find the user's cart
        const cart = await Cart.findOne({
            user: req.user._id 
        });

        if (!cart) {
            return errorResponse(res, 404, "Cart not found");
        }

        // find the item in the cart
        const cartItem = cart.items.id(itemId);

        if (!cartItem) {
            return errorResponse(
                res,
                404,
                "Cart item not found"
            );
        }

        // remove the item from the cart

        cart.items.pull({ _id: itemId });

        // save the cart
        await cart.save();
        await populateUserCart(cart);

        return successResponse(
            res,
            200,
            "Cart item deleted successfully",
            cart
        );
    } catch (error) {
        console.error("Delete cart item error:", error);
        if (error.name === "CastError") {
            return errorResponse(res, 400, "Invalid cart item ID");
        }

        return errorResponse(
            res, 
            500, 
            "Failed to delete cart item");
    }
}

// clear cart once

async function clearCart(req, res) {
    try {
        const cart = await Cart.findOne({ 
            user: req.user._id 
        });

        if(!cart) {
            return successResponse(
                res,
                200,
                "Cart is already empty",
                {
                    user: req.user._id,
                    items: []
                }
            );
        }

        cart.items = [];

        await cart.save();

        return successResponse(
            res,
            200,
            "Cart cleared successfully",
            cart
        );
    }
    catch(error) {
        console.error("Clear cart error:", error);
        return errorResponse(
            res,
            500,
            "Failed to clear cart"
        );
    }
}

module.exports = {
    addToCart,
    getCart,
    updateCartItem,
    removeCartItem,
    clearCart
};