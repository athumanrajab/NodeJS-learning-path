const express = require('express');
const tourController = require('../controllers/tourController');
const authController = require('../controllers/authController');
const validateTourQuery = require('../utils/validateTourQuery');

const router = express.Router();

// NOTE: API aliases to implement

// TODO: 1. Get all easy tours
// router
//   .route('/easy-tours')
//   .get(tourController.getEasyTour, tourController.getAllTours);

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
