const Tour = require('../models/tourModel');
// const APIFeatures = require('../utils/apiFeatures');
const catchAsyncError = require('../utils/catchAsyncError');
// const AppError = require('../utils/appError');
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
exports.getAllTours = factory.getAll(Tour);
// exports.getAllTours = catchAsyncError(async (req, res, next) => {
//   // Build the Mongoose query chain using the Zod-validated query object
//   // (Fallback to req.query if a route ever runs without validateTourQuery)
//   const features = new APIFeatures(Tour.find(), req.validatedQuery || req.query)
//     .filter()
//     .sort()
//     .limitFields()
//     .paginate();

//   // Execute the final built query against MongoDB
//   const tours = await features.query;

//   // Send HTTP 200 (OK) response formatted according to the JSend specification
//   res.status(200).json({
//     status: 'success',
//     requestedAt: req.requestTime,
//     results: tours.length,
//     data: {
//       tours,
//     },
//   });
// });

// TODO: Implementing GET tour by id functionality
exports.getTour = factory.getOne(Tour, { path: 'reviews' });
// exports.getTour = catchAsyncError(async (req, res, next) => {
//   // Fetch tour by ID and attach matching Review docs via the virtual 'reviews' field
//   const tour = await Tour.findById(req.params.id).populate('reviews');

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

// ============================================================================
// TODO: GET TOUR STATS CONTROLLER (MongoDB Aggregation Pipeline)
// ============================================================================
// Computes summary statistics (tour count, rating metrics, and price ranges)
// grouped by tour difficulty for top-rated tours (ratingsAverage >= 4.5).
//
// Pipeline Execution Flow:
// 1. tourModel's pre('aggregate') middleware runs first and automatically
//    prepends `{ $match: { secretTour: { $ne: true } } }` to `this.pipeline()`.
// 2. Stage 1 ($match): Filters to tours with `ratingsAverage >= 4.5`.
// 3. Stage 2 ($group): Groups matching tours by uppercase `difficulty` and
//    calculates totals, averages, minimums, and maximums.
// 4. Stage 3 ($sort): Orders the grouped buckets by `avgPrice` ascending.
// ============================================================================
exports.getTourStats = catchAsyncError(async (req, res, next) => {
  // Execute aggregation pipeline on the Tour collection (returns plain JS objects, not Mongoose Documents)
  const stats = await Tour.aggregate([
    // ------------------------------------------------------------------------
    // STAGE 1: $match (Filter Documents)
    // ------------------------------------------------------------------------
    // Acts like a MongoDB find() query—narrows down documents before grouping
    {
      $match: { ratingsAverage: { $gte: 4.5 } },
    },

    // ------------------------------------------------------------------------
    // STAGE 2: $group (Group & Accumulate Metrics)
    // ------------------------------------------------------------------------
    // `_id` defines the grouping key; accumulator operators ($sum, $avg, $min, $max)
    // compute values across all documents in each group
    {
      $group: {
        _id: { $toUpper: '$difficulty' }, // Group by difficulty in uppercase ('EASY', 'MEDIUM', 'DIFFICULT')
        numTours: { $sum: 1 }, // Add 1 for each tour document entering this group
        numRatings: { $sum: '$ratingsQuantity' }, // Total number of ratings across all tours in the group
        avgRating: { $avg: '$ratingsAverage' }, // Mean rating score for this difficulty tier
        avgPrice: { $avg: '$price' }, // Mean tour price for this difficulty tier
        minPrice: { $min: '$price' }, // Lowest tour price in this group
        maxPrice: { $max: '$price' }, // Highest tour price in this group
      },
    },

    // ------------------------------------------------------------------------
    // STAGE 3: $sort (Order Output Results)
    // ------------------------------------------------------------------------
    // Must reference the new field names created in $group (1 = ascending, -1 = descending)
    {
      $sort: { avgPrice: 1 },
    },
  ]);

  // Send HTTP 200 (OK) with aggregated statistics in JSend format
  res.status(200).json({
    status: 'success',
    data: {
      stats,
    },
  });
});

// ============================================================================
// TODO: GET MONTHLY PLAN CONTROLLER (MongoDB Aggregation Pipeline)
// ============================================================================
// Calculates the busiest months of a given year by deconstructing each tour's
// `startDates` array, filtering to the requested calendar year, grouping by
// month (1–12), and listing the tour names starting in each month.
//
// Pipeline Execution Flow:
// 1. tourModel's pre('aggregate') middleware runs first and prepends
//    `{ $match: { secretTour: { $ne: true } } }` to `this.pipeline()`.
// 2. $unwind splits each tour into one document per date in `startDates`.
// 3. $match narrows those unwound documents to Jan 1 – Dec 31 of `year`.
// 4. $group buckets documents by month number (`$month`) and collects tour names.
// 5. $addFields + $project rename `_id` to `month` and remove `_id`.
// 6. $sort orders the months from busiest to quietest (`numTourStarts: -1`).
// ============================================================================
exports.getMonthlyPlan = catchAsyncError(async (req, res, next) => {
  // Coerce URL route parameter (:year) from string to number (e.g., '2021' -> 2021)
  const year = +req.params.year;

  const plan = await Tour.aggregate([
    // ------------------------------------------------------------------------
    // STAGE 1: $unwind (Deconstruct Array Field)
    // ------------------------------------------------------------------------
    // Outputs one copy of the tour document for every element in `startDates`
    // (e.g., a tour with 3 start dates becomes 3 separate documents in the pipeline)
    {
      $unwind: '$startDates',
    },

    // ------------------------------------------------------------------------
    // STAGE 2: $match (Filter by Date Range)
    // ------------------------------------------------------------------------
    // Keeps only unwound tour instances falling within the target calendar year
    {
      $match: {
        startDates: {
          $gte: new Date(`${year}-01-01`),
          $lte: new Date(`${year}-12-31`),
        },
      },
    },

    // ------------------------------------------------------------------------
    // STAGE 3: $group (Group by Month & Accumulate)
    // ------------------------------------------------------------------------
    // `$month` extracts the month integer (1 = Jan ... 12 = Dec) from `startDates`
    {
      $group: {
        _id: { $month: '$startDates' },
        numTourStarts: { $sum: 1 }, // Count total tour departures in this month
        tours: { $push: '$name' }, // Build an array of tour names starting in this month
      },
    },

    // ------------------------------------------------------------------------
    // STAGE 4: $addFields (Create Readable Field)
    // ------------------------------------------------------------------------
    // Copies the month number from `_id` into a clearer `month` property
    {
      $addFields: { month: '$_id' },
    },

    // ------------------------------------------------------------------------
    // STAGE 5: $project (Shape Output Fields)
    // ------------------------------------------------------------------------
    // Removes `_id` from final output (0 = exclude field, 1 = include field)
    {
      $project: {
        _id: 0,
      },
    },

    // ------------------------------------------------------------------------
    // STAGE 6: $sort (Order by Busiest Month First)
    // ------------------------------------------------------------------------
    // Sorts grouped months in descending order (-1) by `numTourStarts`
    {
      $sort: { numTourStarts: -1 },
    },
  ]);

  // Send HTTP 200 (OK) with active month count and monthly breakdown
  res.status(200).json({
    status: 'success',
    results: plan.length,
    data: {
      plan,
    },
  });
});
