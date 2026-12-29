const Review = require('../models/reviewModel');
// const catchAsyncError = require('../utils/catchAsyncError');
const factory = require('./handlerFactory');

// ============================================================================
// TODO: GET ALL REVIEWS CONTROLLER
// ============================================================================
// Fetches review documents from MongoDB and returns a JSend JSON response.
// Supports both standalone and nested routes via `mergeParams: true`:
//   - GET /api/v1/reviews                 -> filter is {} (returns all reviews)
//   - GET /api/v1/tours/:tourId/reviews   -> filter is { tour: tourId } (returns reviews for that tour)
// (Note: Any pre(/^find/) query middleware in reviewModel.js—such as populating
// 'tour' and 'user' references—runs automatically before Review.find() resolves.)
// ============================================================================
exports.getAllReviews = factory.getAll(Review);
// exports.getAllReviews = catchAsyncError(async (req, res, next) => {
//   // Build dynamic query filter: scope to a specific tour if :tourId exists in URL params
//   let filter = {};
//   if (req.params.tourId) filter = { tour: req.params.tourId };

//   // Query MongoDB using the filter (empty object matches all documents)
//   const reviews = await Review.find(filter);

//   // Send HTTP 200 (OK) with total review count and the array of review documents
//   res.status(200).json({
//     status: 'success',
//     results: reviews.length,
//     data: {
//       reviews,
//     },
//   });
// });

exports.setTourAndUserId = (req, res, next) => {
  // Allow nested routes
  if (!req.body.tour) req.body.tour = req.params.tourId;
  if (!req.body.user) req.body.user = req.user.id;

  next();
};

// ============================================================================
// TODO: CREATE NEW REVIEW CONTROLLER
exports.createReview = factory.createOne(Review);
// Inserts a new review document into MongoDB using the payload in req.body
// (which includes review text, rating, tour ID, and user ID).
// ============================================================================
// exports.createReview = catchAsyncError(async (req, res, next) => {
//   // Allow nested routes
//   if (!req.body.tour) req.body.tour = req.params.tourId;
//   if (!req.body.user) req.body.user = req.user.id;

//   // Create and validate the new Review document against reviewSchema
//   const newReview = await Review.create(req.body);

//   // Send HTTP 201 (Created) with the newly saved review document
//   res.status(201).json({
//     status: 'success',
//     data: {
//       review: newReview,
//     },
//   });
// });

// Delete Review by using deleteOne from handlerFactory.js
exports.deleteReview = factory.deleteOne(Review);

exports.updateReview = factory.updateOne(Review);

exports.getReview = factory.getOne(Review);
