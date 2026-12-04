const express = require('express');
const tourController = require('./../controllers/tourController');

const router = express.Router();

// NOTE: Params middleware -Is the middleware that only run for a certain parameter
// In this case it will run in all routes that has id parameter
router.param('id', tourController.checkID);

router
  .route('/')
  .get(tourController.getAllTours)
  .post(tourController.checkBody, tourController.createTour); //TRICK: Chaining multiple middleware, they are executed in the defined order

router
  .route('/:id')
  .get(tourController.getTour)
  .patch(tourController.updateTour)
  .delete(tourController.deleteTour);

module.exports = router;
