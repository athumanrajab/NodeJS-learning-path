const mongoose = require('mongoose');

// ============================================================================
// TODO: REVIEW SCHEMA & MODEL (Parent Referencing)
// Stores user reviews for tours. Uses PARENT REFERENCING ('tour' and 'user'
// ObjectIds) instead of child referencing on Tour/User because a single tour
// can accumulate thousands of reviews over time (avoiding unbounded array growth
// and MongoDB's 16MB document size limit).
// ============================================================================
const reviewSchema = new mongoose.Schema(
  {
    // The written review text (renamed from 'reviews' to singular 'review' to match Natours data)
    review: {
      type: String,
      required: [true, 'Review can not be empty!'],
    },

    // Numerical star rating constrained between 1.0 and 5.0
    rating: {
      type: Number,
      min: [1, 'Rating must be above 1.0'],
      max: [5, 'Rating must be below 5.0'],
    },

    // Timestamp when the review was posted (pass Date.now without () so it runs on each insert)
    createdAt: {
      type: Date,
      default: Date.now,
    },

    // Parent reference to the Tour being reviewed
    tour: {
      type: mongoose.Schema.ObjectId,
      ref: 'Tour',
      required: [true, 'Review must belong to a tour!'],
    },

    // Parent reference to the User who wrote the review
    user: {
      type: mongoose.Schema.ObjectId,
      ref: 'User',
      required: [true, 'Review must belong to a user!'],
    },
  },
  {
    toJSON: { virtuals: true }, // Include virtual properties when the document is converted to JSON (e.g., API responses)
    toObject: { virtuals: true }, // Include virtual properties when the document is converted to a plain JavaScript object
  },
);

reviewSchema.pre(/^find/, function () {
  this.populate({
    path: 'tour',
    select: 'name',
  }).populate({
    path: 'user',
    select: 'name photo',
  });
});

const Review = mongoose.model('Review', reviewSchema);

module.exports = Review;
