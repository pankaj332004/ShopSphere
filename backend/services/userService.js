// services/user.service.js
const bcrypt = require("bcryptjs");
const User = require("../models/models.user");
const AppError = require("../utils/appError");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Get current user's profile
async function getProfile(userId) {
  const user = await User.findById(userId).select("-password").lean();
  if (!user) {
    throw new AppError("User not found", 404);
  }
  return user;
}

// Update allowed profile fields (username, email)
async function updateProfile(userId, { username, email }) {
  const updates = {};

  if (username !== undefined) {
    const normalizedUsername = String(username).trim().toLowerCase();
    if (!normalizedUsername) {
      throw new AppError("Username cannot be empty", 400);
    }
    updates.username = normalizedUsername;
  }

  if (email !== undefined) {
    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      throw new AppError("Please provide a valid email address", 400);
    }
    updates.email = normalizedEmail;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError("Provide username or email to update", 400);
  }

  // Check uniqueness across other users
  const duplicateQuery = [];
  if (updates.email) duplicateQuery.push({ email: updates.email });
  if (updates.username) duplicateQuery.push({ username: updates.username });

  const existingUser = await User.findOne({
    _id: { $ne: userId },
    $or: duplicateQuery,
  }).lean();

  if (existingUser) {
    throw new AppError("Email or username is already in use", 409);
  }

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true }
  ).select("-password");

  if (!updatedUser) {
    throw new AppError("User not found", 404);
  }

  return updatedUser;
}

// Change password after verifying currentPassword
async function changePassword(userId, { currentPassword, newPassword }) {
  if (!currentPassword || !newPassword) {
    throw new AppError("Current password and new password are required", 400);
  }

  if (String(newPassword).length < 8) {
    throw new AppError("New password must be at least 8 characters", 400);
  }

  if (currentPassword === newPassword) {
    throw new AppError(
      "New password must be different from current password",
      400
    );
  }

  const user = await User.findById(userId).select("+password");
  if (!user) {
    throw new AppError("User not found", 404);
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new AppError("Current password is incorrect", 401);
  }

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  await user.save();

  return {
    _id: user._id,
    username: user.username,
    email: user.email,
    role: user.role,
  };
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
};