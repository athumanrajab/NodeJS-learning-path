const AppError = require('../utils/appError');
const catchAsyncError = require('../utils/catchAsyncError');

// ============================================================================
// TODO: FACTORY HANDLER: DELETE ONE DOCUMENT
// ============================================================================
// Uses a JavaScript closure: calling `deleteOne(Model)` returns an Express
// async route handler that remembers `Model` (e.g., Tour, Review, User).
// Replaces repetitive deleteTour, deleteReview, and deleteUser controllers.
// ============================================================================
exports.deleteOne = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // 1. Find document by URL :id param and permanently remove it from MongoDB
    //    (Triggers any findOneAndDelete middleware hooks defined on `Model`)
    const doc = await Model.findByIdAndDelete(req.params.id);

    // 2. Guard clause: if no document matched :id, forward a 404 operational error
    //    to the global error handling middleware
    if (!doc) {
      return next(new AppError('No document found with that ID', 404));
    }

    // 3. Send HTTP 204 (No Content) per REST conventions for successful deletions
    //    (Express strips the JSON body on 204 responses, leaving data as null)
    res.status(204).json({
      status: 'success',
      data: null,
    });
  });

// ============================================================================
// TODO: FACTORY HANDLER: UPDATE ONE DOCUMENT
// ============================================================================
// Uses a JavaScript closure: calling `updateOne(Model)` returns an Express
// async route handler bound to `Model` (e.g., Tour, Review, User).
// Replaces repetitive updateTour, updateReview, and updateUser controllers.
//
// ⚠️ Important Caveat:
// `findByIdAndUpdate` triggers `findOneAndUpdate` query middleware—NOT
// `pre('save')` document middleware. Never use this factory for updating
// passwords (use `authController.updatePassword` + `.save()` instead).
// ============================================================================
exports.updateOne = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // 1. Find document by URL :id param and apply partial updates from req.body
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: 'after', // Mongoose 9: return the modified document instead of the original (replaces deprecated `new: true`)
      runValidators: true, // Re-run schema validators on the updated fields (off by default on updates)
    });

    // 2. Guard clause: if no document matched :id, forward a 404 operational error
    if (!doc) {
      return next(new AppError('No document found with that ID', 404));
    }

    // 3. Send HTTP 200 (OK) with the updated document wrapped in JSend format
    res.status(200).json({
      status: 'success',
      data: {
        data: doc,
      },
    });
  });

exports.createOne = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // Insert the incoming request body as a new Tour document (triggers schema validation & pre-save hooks)
    const doc = await Model.create(req.body);

    res.status(201).json({
      status: 'success',
      data: {
        data: doc,
      },
    });
  });
