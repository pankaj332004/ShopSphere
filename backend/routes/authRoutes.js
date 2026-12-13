const express = require("express");
const router = express.Router();
const {
    registerUser,
    loginUser,
    logoutUser
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");
const { successResponse, errorResponse } = require("../utils/apiResponse");  

// Register route
router.post("/register", registerUser);

// Login route
router.post("/login", loginUser);

// Logout route
router.post("/logout", logoutUser);

// verify login and get current user
router.get("/me", protect, (req, res) => {
    return successResponse(
        res,
        200,
        "User authenticated successfully",
        {
            user: {
                _id: req.user._id,
                username: req.user.username,
                email: req.user.email,
                role: req.user.role
            }
        }
    );
});

module.exports = router;