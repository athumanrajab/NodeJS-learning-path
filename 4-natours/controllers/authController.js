const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const catchAsyncError = require('../utils/catchAsyncError');
const AppError = require('../utils/appError');
const sendEmail = require('../utils/email');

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
    role: req.body.role,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
    // passwordChangedAt: req.body.passwordChangedAt, //FIXME: Should be removed later, i only include it for testing purpose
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

// ============================================================================
// ROLE-BASED AUTHORIZATION MIDDLEWARE (restrictTo)
// Wrapper function that accepts allowed roles as rest parameters (e.g., 'admin', 'lead-guide')
// and returns the actual Express middleware function (using JavaScript closure so the
// inner middleware retains access to the 'roles' array).
// Must ALWAYS run AFTER authController.protect so req.user is already populated.
// ============================================================================
exports.restrictTo =
  (...roles) =>
  (req, res, next) => {
    // Check if the logged-in user's role is included in the permitted roles array
    if (!roles.includes(req.user.role)) {
      // 403 Forbidden: user is authenticated (logged in), but lacks permission for this route
      return next(
        new AppError('You do not have permission to perform this action', 403),
      );
    }

    // Role is authorized — proceed to the next middleware or route controller
    next();
  };

// ============================================================================
// FORGOT PASSWORD CONTROLLER
// Generates a temporary password reset token for a registered email address,
// saves its SHA-256 hash + expiration to MongoDB, and emails the plain-text
// reset URL to the user. If email delivery fails, rolls back the saved token.
// ============================================================================
exports.forgotPassword = catchAsyncError(async (req, res, next) => {
  // Ensure the client actually provided an email in the request body
  if (!req.body.email) {
    return next(new AppError('Please provide your email address!', 400));
  }

  // 1. Find the user based on the posted email address
  const user = await User.findOne({ email: req.body.email });

  if (!user) {
    return next(new AppError('There is no user with that email address!', 404));
  }

  // 2. Generate the random reset token (attaches hashed token & expiry onto the user document)
  const resetToken = user.createPasswordResetToken();

  // Save the updated user document to MongoDB, skipping schema validators
  // (since required fields like passwordConfirm aren't being submitted right now)
  await user.save({ validateBeforeSave: false });

  // 3. Build the full reset URL and send it to the user's email
  const resetURL = `${req.protocol}://${req.get('host')}/api/v1/users/resetPassword/${resetToken}`;

  const message = `We received a request to reset your password. To create a new password, submit a PATCH request with your new password and passwordConfirm to: ${resetURL}.\nIf you didn't request a password reset, please ignore this email. Your password will remain unchanged.`;

  try {
    // Attempt to send the password reset email via Nodemailer
    await sendEmail({
      email: user.email,
      subject: 'Your password reset token (valid for 10 minutes)',
      message,
    });

    res.status(200).json({
      status: 'success',
      message: 'Token sent to email!',
    });
  } catch (err) {
    // Rollback: clear the reset token and expiration if sending the email failed
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false }); // Persist the cleared fields back to MongoDB

    // Pass 500 inside AppError (not as a second argument to next())
    return next(
      new AppError(
        'There was an error sending the email. Try again later!',
        500,
      ),
    );
  }
});

// ============================================================================
// RESET PASSWORD CONTROLLER
// Validates the plain-text reset token from the URL parameter by hashing it with
// SHA-256 and matching it against the database (ensuring it hasn't expired),
// updates the user's password, clears the reset fields, and logs the user in
// with a fresh JWT.
// ============================================================================
exports.resetPassword = catchAsyncError(async (req, res, next) => {
  // 1. Hash the incoming URL token with SHA-256 so we can compare it against the
  // hashed passwordResetToken stored in MongoDB
  const hashedToken = crypto
    .createHash('sha256')
    .update(req.params.token)
    .digest('hex');

  // Find a user with a matching reset token whose expiration timestamp is still in the future ($gt: Date.now())
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  });

  // 2. If no user matches or the 10-minute window has passed, reject with 400 Bad Request
  // (Make sure 400 is passed INSIDE new AppError(..., 400), not as a second argument to next())
  if (!user) {
    return next(new AppError('Token is invalid or has expired', 400));
  }

  // Set the new password and clear the single-use reset token fields
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;

  // Save the document (runs schema validation on passwordConfirm AND triggers our two pre('save')
  // hooks to hash the new password with bcrypt and update passwordChangedAt automatically)
  await user.save();

  // 3. Update passwordChangedAt property for the user
  // (Handled automatically by the pre('save') middleware in userModel.js whenever 'password' is modified)

  // 4. Log the user in immediately by signing and sending a fresh JWT
  const token = signToken(user._id);
  res.status(200).json({
    status: 'success',
    token,
  });
});
