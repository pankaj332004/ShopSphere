// services/auth.service.js
const User = require("../models/models.user");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const AppError = require("../utils/appError");

const ALLOWED_REGISTRATION_ROLES = ["customer", "seller"];

const createToken = (userID) => {
  return jwt.sign({ id: userID }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES || "7d",
  });
};

async function registerUser({ username, email, password, role }) {
  if (!username || !email || !password) {
    throw new AppError("All fields are required", 400);
  }

  if (String(password).length < 8) {
    throw new AppError("Password must be at least 8 characters", 400);
  }

  if (role && !ALLOWED_REGISTRATION_ROLES.includes(role)) {
    throw new AppError(
      "Invalid role. Only customer or seller registration is allowed",
      400
    );
  }

  const assignedRole =
    role && ALLOWED_REGISTRATION_ROLES.includes(role) ? role : "customer";
  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedUsername = String(username).trim().toLowerCase();

  const existingUser = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  }).lean();

  if (existingUser) {
    throw new AppError("User with this email or username already exists", 409);
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const newUser = await User.create({
    username: normalizedUsername,
    email: normalizedEmail,
    password: hashedPassword,
    role: assignedRole,
  });

  const token = createToken(newUser._id);

  return {
    token,
    user: {
      _id: newUser._id,
      username: newUser.username,
      email: newUser.email,
      role: newUser.role,
    },
  };
}

async function loginUser({ email, password }) {
  if (!email || !password) {
    throw new AppError("Email and password are required", 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select(
    "+password"
  );

  if (!user) {
    throw new AppError("Invalid email or password", 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  const token = createToken(user._id);

  return {
    token,
    user: {
      _id: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
  };
}

module.exports = {
  createToken,
  registerUser,
  loginUser,
};