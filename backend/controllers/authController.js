const User = require('../models/User');
const { signToken } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * @route   POST /api/auth/signup
 * @desc    Register a new user and return a JWT
 * @access  Public
 */
const signup = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    return res.status(409).json({
      success: false,
      message: 'That email is already registered',
      errors: [{ field: 'email', message: 'That email is already registered' }],
    });
  }

  const user = await User.create({ name, email, password });

  res.status(201).json({
    success: true,
    message: 'Account created',
    token: signToken(user._id),
    user: user.toPublic(),
  });
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate a user and return a JWT
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // password has select:false, so ask for it explicitly
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  // Same message for "no such user" and "wrong password" on purpose —
  // it stops the endpoint being used to discover which emails exist.
  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }

  res.json({
    success: true,
    message: 'Logged in',
    token: signToken(user._id),
    user: user.toPublic(),
  });
});

/**
 * @route   GET /api/auth/me
 * @desc    Return the currently logged-in user
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user.toPublic() });
});

module.exports = { signup, login, getMe };
