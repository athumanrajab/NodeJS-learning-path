const AppError = require('../utils/appError');
const catchAsyncError = require('../utils/catchAsyncError');
const APIFeatures = require('../utils/apiFeatures');

// ============================================================================
// TODO: FACTORY HANDLER: DELETE ONE DOCUMENT
// ============================================================================
// Uses a JavaScript closure: calling `deleteOne(Model)` returns an Express
// async route handler that remembers `Model` (e.g., Tour, Review, User).
// Replaces repetitive deleteTour, deleteReview, and deleteUser controllers.
// ============================================================================
exports.deleteOne = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // 1. Find document by URL :id param and permanently remove it from MongoDB
    //    (Triggers any findOneAndDelete middleware hooks defined on `Model`)
    const doc = await Model.findByIdAndDelete(req.params.id);

    // 2. Guard clause: if no document matched :id, forward a 404 operational error
    //    to the global error handling middleware
    if (!doc) {
      return next(new AppError('No document found with that ID', 404));
    }

    // 3. Send HTTP 204 (No Content) per REST conventions for successful deletions
    //    (Express strips the JSON body on 204 responses, leaving data as null)
    res.status(204).json({
      status: 'success',
      data: null,
    });
  });

// ============================================================================
// TODO: FACTORY HANDLER: UPDATE ONE DOCUMENT
// ============================================================================
// Uses a JavaScript closure: calling `updateOne(Model)` returns an Express
// async route handler bound to `Model` (e.g., Tour, Review, User).
// Replaces repetitive updateTour, updateReview, and updateUser controllers.
//
// ⚠️ Important Caveat:
// `findByIdAndUpdate` triggers `findOneAndUpdate` query middleware—NOT
// `pre('save')` document middleware. Never use this factory for updating
// passwords (use `authController.updatePassword` + `.save()` instead).
// ============================================================================
exports.updateOne = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // 1. Find document by URL :id param and apply partial updates from req.body
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, {
      returnDocument: 'after', // Mongoose 9: return the modified document instead of the original (replaces deprecated `new: true`)
      runValidators: true, // Re-run schema validators on the updated fields (off by default on updates)
    });

    // 2. Guard clause: if no document matched :id, forward a 404 operational error
    if (!doc) {
      return next(new AppError('No document found with that ID', 404));
    }

    // 3. Send HTTP 200 (OK) with the updated document wrapped in JSend format
    res.status(200).json({
      status: 'success',
      data: {
        data: doc,
      },
    });
  });

// ============================================================================
// TODO: FACTORY HANDLER: CREATE ONE DOCUMENT
// ============================================================================
// Uses a JavaScript closure: calling `createOne(Model)` returns an Express
// async route handler bound to `Model` (e.g., Tour, Review).
// Replaces repetitive createTour and createReview controllers.
// ============================================================================
exports.createOne = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // 1. Validate req.body against the Model schema, trigger pre('save')
    //    document hooks (e.g., slugify), and insert the new document into MongoDB
    const doc = await Model.create(req.body);

    // 2. Send HTTP 201 (Created) with the newly created document in JSend format
    res.status(201).json({
      status: 'success',
      data: {
        data: doc,
      },
    });
  });

// ============================================================================
// TODO: FACTORY HANDLER: GET ONE DOCUMENT (With Optional Populate)
// ============================================================================
// Uses a JavaScript closure: calling `getOne(Model, populateOptions)` returns an
// Express async route handler bound to `Model` and optional populate config.
//
// Why we build `query` before `await`:
// `Model.findById(...)` returns a Mongoose Query object (not a Promise yet).
// Holding the Query in a variable lets us conditionally chain `.populate()`
// before executing the database request with `await query`.
// ============================================================================
exports.getOne = (Model, populateOptions) =>
  catchAsyncError(async (req, res, next) => {
    // 1. Initialize the Mongoose Query (does NOT hit MongoDB until awaited)
    const query = Model.findById(req.params.id);

    // 2. Conditionally attach populate options (e.g., virtual populate 'reviews' on Tour)
    if (populateOptions) query.populate(populateOptions);

    // 3. Execute the query (also triggers any pre(/^find/) middleware on `Model`)
    const doc = await query;

    // 4. Guard clause: forward a 404 operational error if no document matched :id
    if (!doc) {
      return next(new AppError('No document found with that ID', 404));
    }

    // 5. Send HTTP 200 (OK) with the document wrapped in JSend format
    res.status(200).json({
      status: 'success',
      data: {
        data: doc,
      },
    });
  });

exports.getAll = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // TRICK: Allowed for nested routes
    // Build dynamic query filter: scope to a specific tour if :tourId exists in URL params
    let filter = {};
    if (req.params.tourId) filter = { tour: req.params.tourId };

    // Build the Mongoose query chain using the Zod-validated query object
    // (Fallback to req.query if a route ever runs without validateTourQuery)
    const features = new APIFeatures(
      Model.find(filter),
      req.validatedQuery || req.query,
    )
      .filter()
      .sort()
      .limitFields()
      .paginate();

    // Execute the final built query against MongoDB
    const doc = await features.query;

    // Send HTTP 200 (OK) response formatted according to the JSend specification
    res.status(200).json({
      status: 'success',
      requestedAt: req.requestTime,
      results: doc.length,
      data: {
        data: doc,
      },
    });
  });

// ============================================================================
// TODO: FACTORY HANDLER: GET ALL DOCUMENTS (With Filtering, Sorting, Fields & Pagination)
// ============================================================================
// Uses a JavaScript closure: calling `getAll(Model)` returns an Express async
// route handler bound to `Model` (e.g., Tour, Review, User).
//
// Key Integrations:
// 1. Nested Routes: Checks `req.params.tourId` so `GET /tours/:tourId/reviews`
//    automatically scopes `Review.find()` to that specific tour.
// 2. Express 5 Compatibility: Reads `req.validatedQuery || req.query` because
//    `req.query` is a read-only getter in Express 5.
// 3. Mongoose 9 Security: `sanitizeFilter: true` (set globally) protects
//    `Model.find(filter)` and `APIFeatures.filter()` from NoSQL injection.
// ============================================================================
exports.getAll = (Model) =>
  catchAsyncError(async (req, res, next) => {
    // 1. Nested-route support: scope query to :tourId when mounted under /tours/:tourId/reviews
    //    (For standalone routes like /tours or /reviews, `filter` stays {} to match all docs)
    let filter = {};
    if (req.params.tourId) filter = { tour: req.params.tourId };

    // 2. Build the Mongoose Query chain via APIFeatures using Zod-validated query params
    //    (Falls back to read-only req.query if no validation middleware ran on the route)
    const features = new APIFeatures(
      Model.find(filter),
      req.validatedQuery || req.query,
    )
      .filter()
      .sort()
      .limitFields()
      .paginate();

    // 3. Execute the final chained query against MongoDB (triggers any pre(/^find/) hooks)
    const doc = await features.query;

    // 4. Send HTTP 200 (OK) with document count and results in JSend format
    res.status(200).json({
      status: 'success',
      requestedAt: req.requestTime,
      results: doc.length,
      data: {
        data: doc,
      },
    });
  });
