const mongoose = require('mongoose');
const slugify = require('slugify');

// Creating a simple SCHEMA
const tourSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'A tour must have a name'], //Here on the array you can specify boolean value as the first element and the error to be shown incase the something is wrong
      unique: true,
      trim: true,
      maxlength: [40, 'A tour must have less or equal than 40 characters'],
      minlength: [10, 'A tour must have more or equal than 10 characters'],
      // validate: [
      //   validator.isAlpha,
      //   'Tour name must only contain letters and not spaces',
      // ],
    },
    slug: String,
    duration: {
      type: Number,
      required: [true, 'A tour must have a duration'],
    },
    maxGroupSize: {
      type: Number,
      required: [true, 'A tour must have a group size'],
    },
    difficulty: {
      type: String,
      required: [true, 'A tour must have a difficulty'],
      enum: {
        values: ['easy', 'medium', 'difficult'],
        message: 'Difficulty is either: easy, medium, difficult',
      },
    },
    ratingsAverage: {
      type: Number,
      default: 4.5,
      min: [1, 'Rating must be above 1.0'],
      max: [5, 'Rating must be below 5.0'],
    },
    ratingsQuantity: {
      type: Number,
      default: 0,
    },
    price: {
      type: Number,
      required: [true, 'A tour must have price'],
    },
    priceDiscount: {
      type: Number,
      validate: {
        validator: function (val) {
          // This only points to current doc on NEW document creation
          return val < this.price;
        },
        message: 'Discount price ({VALUE}) should be below regular price',
      },
    },
    summary: {
      type: String,
      trim: true, //remove all the white space from the begining and to the end of the string,
      required: [true, 'A tour must have a description'],
    },
    description: {
      type: String,
      trim: true,
    },
    imageCover: {
      type: String,
      required: [true, 'A tour must have a cover image'],
    },
    image: [String],
    createdAt: {
      type: Date,
      default: Date.now(),
      select: false,
    },
    startDates: [Date],
    secretTour: {
      type: Boolean,
      default: false,
    },
    startLocation: {
      // Stores the tour's starting location using GeoJSON format.
      // MongoDB requires at least a `type` and `coordinates` field
      // to represent a GeoJSON geometry object.
      type: {
        type: String,
        default: 'Point', // Specifies the GeoJSON geometry type as a Point (a single geographic location).
        enum: ['Point'],
      },
      // Coordinates must follow the [longitude, latitude] order.
      coordinates: [Number],
      // Human-readable address of the starting location.
      address: String,
      // Additional description of the starting location.
      description: String,
    },
    locations: [
      {
        // Embedded documents: each location is stored directly inside the Tour document
        // as an array element, rather than being stored in a separate MongoDB collection.
        // Stores each tour stop using GeoJSON format.
        // MongoDB requires the `type` and `coordinates` fields
        // to represent a GeoJSON geometry object.
        type: {
          type: String,
          // Specifies the geometry type as a single geographic point.
          default: 'Point',
          enum: ['Point'],
        },
        // Stores coordinates in [longitude, latitude] order.
        coordinates: [Number],
        // Human-readable address of this tour stop.
        address: String,
        // Additional description of the starting location.
        description: String,
        // Indicates which day of the tour participants will visit this location.
        day: Number,
      },
    ],
    // ============================================================================
    // CHILD REFERENCING: Tour Guides
    // Stores an array of MongoDB ObjectIds referencing documents in the 'User'
    // collection rather than embedding full user objects inside the Tour document.
    // Using ref: 'User' tells Mongoose which model to query when we call .populate('guides')
    // so we can dynamically fetch full guide details at query time without duplicating data.
    // ============================================================================
    guides: [
      {
        type: mongoose.Schema.ObjectId, // Expects valid MongoDB ObjectId values
        ref: 'User', // Links each ObjectId to the 'User' model for .populate()
      },
    ],
  },
  {
    toJSON: { virtuals: true }, // Include virtual properties when the document is converted to JSON (e.g., API responses)
    toObject: { virtuals: true }, // Include virtual properties when the document is converted to a plain JavaScript object
  },
);

// ============================================================================
// TODO: SCHEMA INDEXES (Query Performance Optimization)
// ============================================================================
// Indexes store sorted B-tree references to documents outside the collection,
// allowing MongoDB to avoid slow full-collection scans (COLLSCAN) in favor of
// fast index scans (IXSCAN) on frequently queried fields.
//
// ⚠️ Trade-off: Each index speeds up reads, but consumes RAM/disk and adds
// slight overhead to write operations (create/update/delete) because MongoDB
// must update the index alongside the document. Only index high-read fields!

// 1. Compound Index: speeds up combined price + ratingsAverage queries
//    (e.g., GET /tours?price[lt]=1000&ratingsAverage[gte]=4.7)
//    Note: Because `price` is the leading prefix field, MongoDB can ALSO reuse
//    this index for standalone `price` queries, though NOT for standalone
//    `ratingsAverage` queries (1 = ascending, -1 = descending).
tourSchema.index({ price: 1, ratingsAverage: 1 });

// 2. Single-Field Index: speeds up lookups by URL-friendly `slug`
//    (e.g., GET /tours/:slug on tour detail pages)
tourSchema.index({ slug: 1 });

// ============================================================================
// NOTE: Virtual property:
// TODO: VIRTUAL POPULATE
// ============================================================================
// Connects Tour (parent) to Review (child) without storing an array of
// review ObjectIds on the Tour document (prevents unbounded array growth).
// It is not stored in database
tourSchema.virtual('reviews', {
  ref: 'Review', // Name of the Mongoose model to query
  foreignField: 'tour', // Field name in ReviewModel that stores the Tour's ID
  localField: '_id', // Field name in TourModel that matches foreignField
});

// ============================================================================
// MONGOOSE MIDDLEWARE (PRE & POST HOOKS)
// Middleware lets us run functions before ('pre') or after ('post') specific
// Mongoose events. There are 4 types: document, query, aggregate, and model.
// ============================================================================

// ----------------------------------------------------------------------------
// NOTE: 1.DOCUMENT MIDDLEWARE
// Runs before/after a document event. 'this' points to the current document.
// Triggers on .save() and .create() — NOT on .insertMany() or update queries.
// ----------------------------------------------------------------------------

// Pre-save hook: generates a URL-friendly slug from the tour name before saving
tourSchema.pre('save', function () {
  this.slug = slugify(this.name, { lower: true });
});

// ============================================================================
// TODO: PRE-SAVE MIDDLEWARE: Populate Tour Guides (Embedding)
// Retrieves the complete User documents for the guide IDs stored in the Tour.
// Promise.all() executes all findById() queries concurrently and waits for all
// queries to resolve before replacing the guide IDs with User documents.
//
// DOWNSIDE OF EMBEDDING GUIDES:
// Embedding complete User documents inside Tour documents duplicates user data.
// If a guide changes their name, email, or role (e.g., from 'guide' to
// 'lead-guide'), we would need to update that information in every Tour document
// where the guide is embedded. This creates extra database operations and makes
// maintaining data consistency more difficult.
//
// Referencing guides by their IDs avoids this duplication because we can retrieve
// their latest User information whenever needed.
// ============================================================================
// tourSchema.pre('save', async function () {
//   const guidesResults = await Promise.all(
//     this.guides.map((guideId) => User.findById(guideId)),
//   );
//   this.guides = guidesResults;
// });

// ----------------------------------------------------------------------------
// NOTE: 2. QUERY MIDDLEWARE
// Runs before/after a query executes. 'this' points to the current Query object.
// Using the regex /^find/ applies this hook to find, findOne, findOneAndUpdate,
// findOneAndDelete, and findOneAndRemove.
// ----------------------------------------------------------------------------

// Pre-find hook: records query start time and filters out secret tours
// tourSchema.pre(/^find/, function () {
//   this.start = Date.now();
//   this.find({ secretTour: mongoose.trusted({ $ne: true }) });
// });

// ============================================================================
// TODO: QUERY MIDDLEWARE: Populate Tour Guides
// Runs automatically before any query starting with 'find' (find, findOne,
// findById, findOneAndUpdate, etc.).
// Replaces the array of User ObjectIds in 'guides' with the actual referenced
// User documents from the 'users' collection at query time (without duplicating
// user data inside the Tour document in MongoDB).
// ============================================================================
tourSchema.pre(/^find/, function () {
  // 'this' points to the current Mongoose Query object
  this.populate({
    path: 'guides', // Field name in tourSchema containing User ObjectIds
    select: '-__v -passwordChangedAt', // Exclude internal/sensitive fields from populated guide objects
  });
});

// Post-find hook: receives matched documents and logs total query execution time
// (Must use regular 'function' instead of arrow function so 'this' stays bound)
// tourSchema.post(/^find/, function (docs) {
//   console.log(`The query took ${Date.now() - this.start} milliseconds`);
// });

// ----------------------------------------------------------------------------
// NOTE: 3. AGGREGATION MIDDLEWARE
// Runs before/after an aggregation pipeline executes.
// 'this' points to the current Aggregation object.
// ----------------------------------------------------------------------------

// Pre-aggregate hook: prepends a $match stage to exclude secret tours from all stats
tourSchema.pre('aggregate', function () {
  // this.pipeline() returns the array of aggregation stages; unshift() adds to the start
  this.pipeline().unshift({ $match: { secretTour: { $ne: true } } });
});

// Creating a model from the created schema
const Tour = mongoose.model('Tour', tourSchema);

// Exporting the Tour model
module.exports = Tour;
