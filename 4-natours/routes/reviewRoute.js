const express = require('express');
const reviewController = require('../controllers/reviewController');
const authController = require('../controllers/authController');

// ============================================================================
// TODO: REVIEW ROUTER (/api/v1/reviews)
// Defines endpoints for reading and creating tour reviews.
// ============================================================================

// ============================================================================
// TODO: EXPRESS ROUTER CONFIGURATION (Nested Route Parameter Merging)
// ============================================================================
// By default, Express routers only have access to URL parameters defined on
// their own routes (e.g., '/:id').
// Setting `{ mergeParams: true }` allows reviewRouter to inherit `req.params.tourId`
// from the parent router (`router.use('/:tourId/reviews', reviewRouter);`),
// letting the same '/' route handle both:
//   - GET / POST /api/v1/reviews                 (req.params.tourId is undefined)
//   - GET / POST /api/v1/tours/:tourId/reviews   (req.params.tourId is populated)
const router = express.Router({ mergeParams: true });

// Require authentication for all review endpoints mounted on this router.
router.use(authController.protect);

// ============================================================================
// TODO: REVIEW ROUTES (Handles Both Standalone & Nested Tour Review Endpoints)
// ============================================================================
// Thanks to `mergeParams: true`, '/' matches two distinct entry points:
//   1. /api/v1/reviews                 -> req.params.tourId is undefined
//   2. /api/v1/tours/:tourId/reviews   -> req.params.tourId is populated
router
  .route('/')
  // Public route: returns all reviews (or only reviews for :tourId if nested)
  .get(reviewController.getAllReviews)
  // Protected & restricted route:
  // 1. authController.protect verifies the JWT & attaches req.user
  // 2. authController.restrictTo('user') blocks admins/guides from posting reviews
  // 3. reviewController.createReview fills missing tour/user IDs from params & req.user, then saves
  .post(
    authController.restrictTo('user'),
    reviewController.setTourAndUserId,
    reviewController.createReview,
  );

router
  .route('/:id')
  .get(reviewController.getReview)
  // Only regular users and admins may modify or delete reviews.
  .patch(
    authController.restrictTo('user', 'admin'),
    reviewController.updateReview,
  )
  .delete(
    authController.restrictTo('user', 'admin'),
    reviewController.deleteReview,
  );

module.exports = router;
