const User = require("../models/models.user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const {
    successResponse,
    errorResponse
} = require("../utils/apiResponse");

const createToken = (userID) => {
    return jwt.sign(
        { id: userID }, 
        process.env.JWT_SECRET, 
        { 
            expiresIn: process.env.JWT_EXPIRES || "7d" 
        }
    );
};

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
};

async function registerUser(req, res) {
    try {
        const { username, email, password, role } = req.body;

        if (!username || !email || !password) {
            return errorResponse(
                res, 400, "All fields are required"
            );
        }

        if (password.length < 8) {
            return errorResponse(
                res, 400, "Password must be at least 8 characters"
            );
        }

        const allowedRoles = ["customer", "seller"];
        const assignedRole = role && allowedRoles.includes(role) ? role : "customer";
        if (role && !allowedRoles.includes(role)) {
            return errorResponse(
                res, 400, "Invalid role. Only customer or seller registration is allowed"
            );
        }

        const normalizedEmail = email.trim().toLowerCase();
        const normalizedUsername = username.trim().toLowerCase();

        // Check if user already exists
        const existingUser = await User.findOne({ 
            $or: [{ email: normalizedEmail }, { username: normalizedUsername }]
        });

        if (existingUser) {
            return errorResponse(
                res, 409, "User with this email or username already exists"
            );
        }

        // Hash the password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create new user
        const newUser = await User.create({
            username: normalizedUsername,
            email: normalizedEmail,
            password: hashedPassword,
            role: assignedRole
        });

        // Generate token
        const token = createToken(newUser._id);

        // Set cookie
        res.cookie("token", token, cookieOptions);

        return successResponse(
            res,
            201,
            "User registered successfully",
            {
                _id: newUser._id,
                username: newUser.username,
                email: newUser.email,
                role: newUser.role
            }
        );

    } catch (error) {
        console.error(error);

        if (error.code === 11000) {
            return errorResponse(
                res, 409, "User already exists"
            );
        }

        return errorResponse(
            res, 
            500, 
            "Internal server error"
        );
    }
}

async function loginUser(req, res) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return errorResponse(
                res, 400, "Email and password are required"
            );
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check if user exists
        const user = await User.findOne({ 
            email: normalizedEmail 
        }).select("+password");

        if (!user) {
            return errorResponse(
                res, 401, "Invalid email or password"
            );
        }
        // Compare password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return errorResponse(
                res, 401, "Invalid email or password"
            );
        }
        // Generate token
        const token = createToken(user._id);

        // Set cookie
        res.cookie("token", token, cookieOptions);

        return successResponse(
            res, 
            200, 
            "Login successful",
            {
                _id: user._id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        );
    } catch (error) {
        console.error(error);
        return errorResponse(
            res, 
            500, 
            "Internal server error"
        );
    }
}


async function logoutUser(req, res) {
    try {
        res.clearCookie("token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/"
        });

        return successResponse(
            res,
            200,
            "Logged out successfully"
        );

    } catch (error) {
        console.error("Logout error:", error);

        return errorResponse(
            res,
            500,
            "Logout failed"
        );
    }
}
    

module.exports = {
    registerUser,
    loginUser,
    logoutUser
};
