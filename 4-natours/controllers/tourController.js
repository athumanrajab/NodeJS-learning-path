const Tour = require('../models/tourModel');
const APIFeatures = require('../utils/apiFeatures');
const catchAsyncError = require('../utils/catchAsyncError');
const AppError = require('../utils/appError');
const factory = require('./handlerFactory');

// // TODO: API aliases to implement for quick access
// exports.getEasyTour = (req, res, next) => {
//   req.tourQuery = {
//     ...req.query,
//     difficulty: 'easy',
//     sort: 'price',
//     fields: 'name,duration,price,difficulty,ratingsAverage',
//   };
//   next();
// };

// ============================================================================
// TODO: GET ALL TOURS CONTROLLER
// Retrieves all matching tour documents using APIFeatures (filtering, sorting,
// field limiting, and pagination).
// Uses req.validatedQuery (populated by validateTourQuery Zod middleware)
// instead of raw req.query so only strictly validated, type-safe parameters
// reach MongoDB.
// ============================================================================
exports.getAllTours = catchAsyncError(async (req, res, next) => {
  // Build the Mongoose query chain using the Zod-validated query object
  // (Fallback to req.query if a route ever runs without validateTourQuery)
  const features = new APIFeatures(Tour.find(), req.validatedQuery || req.query)
    .filter()
    .sort()
    .limitFields()
    .paginate();

  // Execute the final built query against MongoDB
  const tours = await features.query;

  // Send HTTP 200 (OK) response formatted according to the JSend specification
  res.status(200).json({
    status: 'success',
    requestedAt: req.requestTime,
    results: tours.length,
    data: {
      tours,
    },
  });
});

// TODO: Implementing GET tour by id functionality
exports.getTour = catchAsyncError(async (req, res, next) => {
  // Fetch tour by ID and attach matching Review docs via the virtual 'reviews' field
  const tour = await Tour.findById(req.params.id).populate('reviews');

  if (!tour) {
    return next(new AppError('No tour found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      tour,
    },
  });
});

// TODO: Implementing CREATING new tour functionality
exports.createTour = factory.createOne(Tour);
// Create a new tour document in MongoDB (wrapped in catchAsyncError for automatic error forwarding)
// exports.createTour = catchAsyncError(async (req, res, next) => {
//   // Insert the incoming request body as a new Tour document (triggers schema validation & pre-save hooks)
//   const newTour = await Tour.create(req.body);

//   res.status(201).json({
//     status: 'success',
//     data: {
//       tour: newTour,
//     },
//   });
// });

// TODO: Implementing UPDATING tour functionality
exports.updateTour = factory.updateOne(Tour);
// exports.updateTour = catchAsyncError(async (req, res, next) => {
//   const tour = await Tour.findByIdAndUpdate(req.params.id, req.body, {
//     returnDocument: 'after', // Replaces deprecated 'new: true' in Mongoose 9
//     runValidators: true, //instructs Mongoose to run the applicable schema validators against the updated fields.
//   });

//   if (!tour) {
//     return next(new AppError('No tour found with that ID', 404));
//   }

//   res.status(200).json({
//     status: 'success',
//     data: {
//       tour,
//     },
//   });
// });

// TODO: Implementing DELETING tour functionality
exports.deleteTour = factory.deleteOne(Tour);
// exports.deleteTour = catchAsyncError(async (req, res, next) => {
//   const tour = await Tour.findByIdAndDelete(req.params.id);

//   if (!tour) {
//     return next(new AppError('No tour found with that ID', 404));
//   }
//   res.status(204).json({
//     status: 'success',
//     data: null,
//   });
// });

// TODO: Aggregation
exports.getTourStats = catchAsyncError(async (req, res, next) => {
  const stats = await Tour.aggregate([
    {
      $match: { ratingsAverage: { $gte: 4.5 } },
    },
    {
      $group: {
        _id: { $toUpper: '$difficulty' },
        numTours: { $sum: 1 },
        numRatings: { $sum: '$ratingsQuantity' },
        avgRating: { $avg: '$ratingsAverage' },
        avgPrice: { $avg: '$price' },
        minPrice: { $min: '$price' },
        maxPrice: { $max: '$price' },
      },
    },
    {
      $sort: { avgPrice: 1 },
    },
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      stats,
    },
  });
});

exports.getMonthlyPlan = catchAsyncError(async (req, res, next) => {
  const year = +req.params.year;

  const plan = await Tour.aggregate([
    {
      $unwind: '$startDates', // Deconstruct the startDates array so each start date creates a separate tour document
    },
    {
      $match: {
        startDates: {
          $gte: new Date(`${year}-01-01`), // Filter documents to only include tours starting within the requested year
          $lte: new Date(`${year}-12-31`),
        },
      },
    },
    {
      $group: {
        _id: { $month: '$startDates' }, // Group tours by start month and count how many tours start in each month
        numTourStarts: { $sum: 1 },
        tours: { $push: '$name' },
      },
    },
    {
      $addFields: { month: '$_id' }, // Add a readable 'month' field using the month number stored in _id
    },
    {
      $project: {
        _id: 0, // Hide the _id field from the final output (0 = exclude, 1 = include)
      },
    },
    {
      $sort: { numTourStarts: -1 }, // Sort months by number of tour starts in descending order (busiest first)
    },
  ]);

  res.status(200).json({
    status: 'success',
    result: plan.length,
    data: {
      plan,
    },
  });
});
