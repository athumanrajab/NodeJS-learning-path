const express = require('express');
const tourController = require('../controllers/tourController');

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
  .get(tourController.getAllTours)
  .post(tourController.createTour);

router
  .route('/:id')
  .get(tourController.getTour)
  .patch(tourController.updateTour)
  .delete(tourController.deleteTour);

module.exports = router;
