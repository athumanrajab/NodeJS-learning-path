const express = require('express');
const reviewController = require('../controllers/reviewController');
const authController = require('../controllers/authController');

// ============================================================================
// REVIEW ROUTER (/api/v1/reviews)
// Defines endpoints for reading and creating tour reviews.
// ============================================================================
const router = express.Router();

router
  .route('/')
  // Public route: anyone can view all reviews
  .get(reviewController.getAllReviews)
  // Protected & restricted route:
  // 1. authController.protect verifies the user is logged in (attaches req.user)
  // 2. authController.restrictTo('user') ensures only regular users (not admins or guides) can post reviews
  // 3. reviewController.createReview saves the new review to MongoDB
  .post(
    authController.protect,
    authController.restrictTo('user'),
    reviewController.createReview,
  );

module.exports = router;
