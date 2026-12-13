// controllers/authController.js
const authService = require("../services/auth.service");
const { successResponse } = require("../utils/apiResponse");

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

async function registerUser(req, res, next) {
  try {
    const { token, user } = await authService.registerUser(req.body);
    res.cookie("token", token, cookieOptions);

    return successResponse(res, 201, "User registered successfully", user);
  } catch (error) {
    next(error);
  }
}

async function loginUser(req, res, next) {
  try {
    const { token, user } = await authService.loginUser(req.body);
    res.cookie("token", token, cookieOptions);

    return successResponse(res, 200, "Login successful", user);
  } catch (error) {
    next(error);
  }
}

async function logoutUser(req, res, next) {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return successResponse(res, 200, "Logged out successfully");
  } catch (error) {
    next(error);
  }
}

module.exports = {
  registerUser,
  loginUser,
  logoutUser,
};