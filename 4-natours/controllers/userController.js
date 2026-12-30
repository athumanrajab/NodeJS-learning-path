const User = require('../models/userModel');
const catchAsyncError = require('../utils/catchAsyncError');
const AppError = require('../utils/appError');
const factory = require('./handlerFactory');

// ============================================================================
// TODO: HELPER: filterBodyFields
// Creates a sanitized object containing ONLY whitelisted fields from req.body.
// Used in updateMe() to prevent mass-assignment / privilege-escalation attacks
// (e.g., blocking a user from injecting { role: 'admin' } into their update).
// ============================================================================
const filterBodyFields = (bodyObj, ...allowedFields) => {
  // Initialize an empty object to store only the permitted key-value pairs
  const newObj = {};

  // Loop through every property key sent in the incoming request body
  Object.keys(bodyObj).forEach((el) => {
    // Copy the property into newObj only if it is listed in allowedFields
    if (allowedFields.includes(el)) {
      newObj[el] = bodyObj[el];
    }
  });

  // Return the filtered object ready for User.findByIdAndUpdate()
  return newObj;
};

// ============================================================================
// TODO: GET ALL USERS CONTROLLER
// Fetches all active user documents from MongoDB and returns them in a
// standardized JSend JSON response.
// (Note: Any pre(/^find/) query middleware on userSchema—such as filtering out
// inactive users where active: false—runs automatically before User.find() executes.)
// ============================================================================
exports.getAllUsers = factory.getAll(User);
// exports.getAllUsers = catchAsyncError(async (req, res, next) => {
//   // Query MongoDB for all matching user documents (password is excluded via select: false in schema)
//   const users = await User.find();

//   // Send HTTP 200 (OK) with total count and the array of user documents
//   res.status(200).json({
//     status: 'success',
//     results: users.length,
//     data: {
//       users,
//     },
//   });
// });

// Reuse getUser for /me by copying the authenticated user's ID into the route params.
exports.getMe = (req, res, next) => {
  req.params.id = req.user.id;

  next();
};

// ============================================================================
// TODO: UPDATE CURRENT USER PROFILE (updateMe)
// Allows a logged-in user to update their own non-sensitive account details
// (such as name and email). Must run AFTER authController.protect so req.user
// is available.
// Uses findByIdAndUpdate() instead of user.save() because we are NOT modifying
// passwords (avoiding unnecessary passwordConfirm validation errors).
// ============================================================================
exports.updateMe = catchAsyncError(async (req, res, next) => {
  // 1. Reject the request if the user attempts to update password fields on this route
  if (req.body.password || req.body.passwordConfirm) {
    return next(
      new AppError(
        'This route is not for password updates. Please use /updateMyPassword.',
        400,
      ),
    );
  }

  // 2. Filter req.body so ONLY allowed fields ('name', 'email') are passed to MongoDB
  // (Prevents users from injecting sensitive fields like { role: 'admin' })
  const updatedFields = filterBodyFields(req.body, 'name', 'email');

  // 3. Update the logged-in user's document in MongoDB using req.user.id (set by protect)
  // - returnDocument: 'after' returns the newly updated document (replaces deprecated 'new: true' in Mongoose 9)
  // - runValidators: true ensures schema rules (like valid email format) still run on update
  const updatedUser = await User.findByIdAndUpdate(req.user.id, updatedFields, {
    returnDocument: 'after',
    runValidators: true,
  });

  // 4. Send the updated user document back to the client
  res.status(200).json({
    status: 'success',
    data: {
      user: updatedUser,
    },
  });
});

// ============================================================================
// TODO: DEACTIVATE CURRENT USER ACCOUNT (deleteMe — Soft Delete)
// Allows a logged-in user to deactivate their own account without permanently
// erasing their document from MongoDB (allowing future account reactivation).
// Must run AFTER authController.protect so req.user is populated.
// Once active is set to false, the pre(/^find/) middleware in userModel.js
// automatically hides this user from all future queries and login attempts.
// ============================================================================
exports.deleteMe = catchAsyncError(async (req, res, next) => {
  // Soft-delete the logged-in user by setting active: false using req.user.id (set by protect)
  await User.findByIdAndUpdate(req.user.id, { active: false });

  // Send HTTP 204 (No Content) with null data to confirm successful deletion
  res.status(204).json({
    status: 'success',
    data: null,
  });
});

exports.createUser = (req, res) => {
  res.status(500).json({
    status: 'error',
    message: 'This route is not defined. Please use /signup instead!',
  });
};

exports.getUser = factory.getOne(User);

exports.updateUser = factory.updateOne(User);

exports.deleteUser = factory.deleteOne(User);
