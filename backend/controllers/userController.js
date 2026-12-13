// controllers/userController.js
const jwt = require("jsonwebtoken");
const userService = require("../services/user.service");
const { successResponse } = require("../utils/apiResponse");

const createToken = (userID) => {
  return jwt.sign({ id: userID }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || "7d",
  });
};

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const getMe = async (req, res, next) => {
  try {
    const profile = await userService.getProfile(req.user._id);
    return successResponse(res, 200, "Profile fetched successfully", profile);
  } catch (error) {
    next(error);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const updatedUser = await userService.updateProfile(req.user._id, req.body);
    return successResponse(res, 200, "Profile updated successfully", updatedUser);
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const user = await userService.changePassword(req.user._id, req.body);
    const token = createToken(user._id);
    res.cookie("token", token, cookieOptions);

    return successResponse(
      res,
      200,
      "Password changed successfully",
      user
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMe,
  updateMe,
  changePassword,
};