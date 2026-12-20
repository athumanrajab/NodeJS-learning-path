const mongoose = require('mongoose');
const slugify = require('slugify');
// const validator = require('validator');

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
  },
  {
    toJSON: { virtuals: true }, // Include virtual properties when the document is converted to JSON (e.g., API responses)
    toObject: { virtuals: true }, // Include virtual properties when the document is converted to a plain JavaScript object
  },
);

// NOTE: Virtual property: calculates tour duration in weeks without saving it to MongoDB
tourSchema.virtual('durationWeeks').get(function () {
  return this.duration / 7; //The this keyworld points to the current document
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

/*
// Multiple hooks can be chained on the same event:
tourSchema.pre('save', function () {
  console.log('Will save the document...');
});

// Post-save hook: runs after saving completes; receives the saved document
tourSchema.post('save', function (doc) {
  console.log(doc);
});
*/

// ----------------------------------------------------------------------------
// NOTE: 2. QUERY MIDDLEWARE
// Runs before/after a query executes. 'this' points to the current Query object.
// Using the regex /^find/ applies this hook to find, findOne, findOneAndUpdate,
// findOneAndDelete, and findOneAndRemove.
// ----------------------------------------------------------------------------

// Pre-find hook: records query start time and filters out secret tours
tourSchema.pre(/^find/, function () {
  this.start = Date.now();
  this.find({ secretTour: mongoose.trusted({ $ne: true }) });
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
