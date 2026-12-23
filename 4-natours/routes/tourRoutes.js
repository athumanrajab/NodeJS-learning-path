const express = require('express');
const tourController = require('../controllers/tourController');
const authController = require('../controllers/authController');
const validateTourQuery = require('../utils/validateTourQuery');
const reviewRouter = require('./reviewRoute');

const router = express.Router();

// ============================================================================
// TODO: NESTED ROUTES (Mounting Review Router on Tour Router)
// ============================================================================
// Decouples review logic from tourRoutes while keeping RESTful nested URLs:
//   - POST /api/v1/tours/:tourId/reviews  -> creates a review for that tour
//   - GET  /api/v1/tours/:tourId/reviews  -> gets all reviews for that tour
//
// How it flows:
// 1. app.js mounts tourRouter at '/api/v1/tours'
// 2. tourRouter matches '/:tourId/reviews' and hands off control to reviewRouter
// 3. Requires `express.Router({ mergeParams: true })` in reviewRoutes.js so
//    reviewRouter can read `req.params.tourId` from this parent route.
router.use('/:tourId/reviews', reviewRouter);

router.route('/tour-stats').get(tourController.getTourStats);

router.route('/monthly-plan/:year').get(tourController.getMonthlyPlan);

router
  .route('/')
  .get(authController.protect, validateTourQuery, tourController.getAllTours)
  .post(tourController.createTour);

router
  .route('/:id')
  .get(tourController.getTour)
  .patch(tourController.updateTour)
  .delete(
    authController.protect,
    authController.restrictTo('admin', 'lead-guide'),
    tourController.deleteTour,
  );

module.exports = router;
