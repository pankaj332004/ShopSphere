
const jwt = require("jsonwebtoken");
const User = require("../models/models.user");

const {
    errorResponse
} = require("../utils/apiResponse");

// Verify JWT token
async function protect(req, res, next) {
    try {
        // Get token from cookie
        const token = req.cookies?.token;

        if (!token) {
            return errorResponse(
                res,
                401,
                "Not authorized. Please login first."
            );
        }

        // Verify token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Find user in database
        const user = await User.findById(decoded.id);

        if (!user) {
            return errorResponse(
                res,
                401,
                "User not found. Please login again."
            );
        }

        // Store user information in request
        req.user = user;

        // Continue to next middleware/controller
        next();

    } catch (error) {
        console.error("Authentication error:", error);

        return errorResponse(
            res,
            401,
            "Invalid or expired token"
        );
    }
}

module.exports = {
    protect
};
