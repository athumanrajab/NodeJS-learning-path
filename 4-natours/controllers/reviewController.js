const Review = require('../models/reviewModel');
const catchAsyncError = require('../utils/catchAsyncError');

// ============================================================================
// TODO: GET ALL REVIEWS CONTROLLER
// Fetches all review documents from MongoDB and returns them in a JSend
// formatted JSON response.
// (Note: Any pre(/^find/) query middleware in reviewModel.js—such as populating
// 'tour' and 'user' references—runs automatically before Review.find() resolves.)
// ============================================================================
exports.getAllReviews = catchAsyncError(async (req, res, next) => {
  // Query MongoDB for all reviews
  const reviews = await Review.find();

  // Send HTTP 200 (OK) with total review count and the array of review documents
  res.status(200).json({
    status: 'success',
    results: reviews.length,
    data: {
      reviews,
    },
  });
});

// ============================================================================
// TODO: CREATE NEW REVIEW CONTROLLER
// Inserts a new review document into MongoDB using the payload in req.body
// (which includes review text, rating, tour ID, and user ID).
// ============================================================================
exports.createReview = catchAsyncError(async (req, res, next) => {
  // Allow nested routes
  if (!req.body.tour) req.body.tour = req.params.tourId;
  if (!req.body.user) req.body.user = req.user.id;

  // Create and validate the new Review document against reviewSchema
  const newReview = await Review.create(req.body);

  // Send HTTP 201 (Created) with the newly saved review document
  res.status(201).json({
    status: 'success',
    data: {
      review: newReview,
    },
  });
});
