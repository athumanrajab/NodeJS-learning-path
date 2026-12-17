const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const catchAsyncError = require('../utils/catchAsyncError');
const AppError = require('../utils/appError');

// ----------------------------------------------------------------------------
// HELPER: signToken
// Generates a signed JSON Web Token (JWT) embedding the user's MongoDB _id.
// 1st arg: payload (data stored inside the token)
// 2nd arg: secret key from config.env used to sign and later verify authenticity
// 3rd arg: options object defining when the token expires
// ----------------------------------------------------------------------------
const signToken = (id) =>
  jwt.sign({ id: id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });

// ============================================================================
// USER SIGNUP CONTROLLER
// Creates a new user account in MongoDB using only allowed fields from req.body
// (preventing privilege escalation like someone passing role: 'admin'),
// signs a stateless JWT for immediate login, and returns the token + user data.
// ============================================================================
exports.signup = catchAsyncError(async (req, res, next) => {
  // Explicitly pick allowed fields from req.body so users cannot inject restricted fields (e.g., role)
  const newUser = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
    passwordChangedAt: req.body.passwordChangedAt, //FIXME: Should be removed later, i only include it for testing purpose
  });

  // Sign a JWT for the newly created user so they are logged in immediately
  const token = signToken(newUser._id);

  // Send HTTP 201 (Created) along with the JWT and newly created user document
  res.status(201).json({
    status: 'success',
    token,
    data: {
      user: newUser,
    },
  });
});

// ============================================================================
// USER LOGIN CONTROLLER
// Authenticates an existing user with email and password, verifies the hashed
// password via the User instance method, and returns a fresh JWT on success.
// ============================================================================
exports.login = catchAsyncError(async (req, res, next) => {
  const { email, password } = req.body;

  // 1. Check if both email and password were submitted in the request body
  if (!email || !password) {
    return next(new AppError('Please provide email and password!', 400));
  }

  // 2. Find user by email and explicitly include '+password' (since select: false hides it by default)
  const user = await User.findOne({ email: email }).select('+password');

  // Verify user exists and candidate password matches the stored hash
  // (Use a vague 401 message so attackers cannot tell whether the email or password was wrong)
  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError('Incorrect email or password', 401));
  }

  // 3. Credentials are valid — sign a new JWT and send it back to the client
  const token = signToken(user._id);
  res.status(200).json({
    status: 'success',
    token,
  });
});

// ============================================================================
// ROUTE PROTECTION MIDDLEWARE (protect)
// Guards protected routes by verifying the incoming JWT across 4 security checks:
// 1. Extract the Bearer token from the Authorization HTTP header
// 2. Verify the token's signature and expiration using JWT_SECRET
// 3. Confirm the user tied to the token still exists in MongoDB
// 4. Confirm the user has not changed their password since the token was issued
// If all checks pass, attaches the user to req.user and calls next().
// ============================================================================
exports.protect = catchAsyncError(async (req, res, next) => {
  let token;

  // 1. Extract token from the HTTP Authorization header (Format: "Bearer <token>")
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  // Reject request immediately with 401 Unauthorized if no token was provided
  if (!token) {
    return next(
      new AppError('You are not logged in! Please log in to get access.', 401),
    );
  }

  // 2. Verify token signature and expiration (promisify converts callback-based jwt.verify into a Promise)
  // Throws JsonWebTokenError (tampered token) or TokenExpiredError (expired), caught by catchAsyncError
  const decode = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

  // 3. Check if the user belonging to this token still exists in the database
  const currentUser = await User.findById(decode.id);

  if (!currentUser) {
    return next(
      new AppError(
        'The user belonging to this token does no longer exist.',
        401,
      ),
    );
  }

  // 4. Check if the user changed their password AFTER this JWT was issued (decode.iat = issued-at timestamp)
  if (currentUser.changePasswordAfter(decode.iat)) {
    return next(
      new AppError('User recently changed password! Please log in again.', 401),
    );
  }

  // Grant access to the protected route and attach the authenticated user to req for downstream middlewares
  req.user = currentUser;
  next();
});
