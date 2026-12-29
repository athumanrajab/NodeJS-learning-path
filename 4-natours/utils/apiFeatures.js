const mongoose = require('mongoose');

// TODO: Implementing a class for API features
class APIFeatures {
  constructor(query, queryString) {
    this.query = query;
    this.queryString = queryString;
  }

  filter() {
    // NOTE: Basic Filtering

    // Create a shallow copy of req.query so we can separate filtering conditions
    // from other query parameters used for sorting, pagination, and field limiting.
    const queryObj = { ...this.queryString };

    // These parameters are not filtering conditions, so exclude them from queryObj.
    const excludedFields = ['page', 'sort', 'limit', 'fields'];

    // Loop through excludedFields and delete each corresponding property from queryObj.
    excludedFields.forEach((field) => delete queryObj[field]);

    // NOTE: Advanced Filtering

    // Convert queryObj into a JSON string so we can modify the comparison operators.
    let queryStr = JSON.stringify(queryObj);

    // Replace comparison operators with their corresponding MongoDB operators.
    // For example, gte becomes $gte, gt becomes $gt, lte becomes $lte, and lt becomes $lt.
    queryStr = queryStr.replace(/\b(gte|gt|lte|lt)\b/, (match) => `$${match}`);

    // Convert the query JSON back into a filter containing MongoDB operators.
    const filter = JSON.parse(queryStr);

    // Trust validated field conditions so sanitizeFilter preserves operators
    // such as $gte instead of wrapping them as equality values.
    Object.keys(filter).forEach((key) => {
      const value = filter[key];
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        filter[key] = mongoose.trusted(value);
      }
    });

    this.query = this.query.find(filter);

    return this;
  }

  sort() {
    // NOTE: Sorting
    // Check whether the client has provided a sorting parameter.
    if (this.queryString.sort) {
      // Convert comma-separated sorting fields into a space-separated string.
      // Example: price,rating becomes price rating.
      const sortBy = this.queryString.sort.split(',').join(' ');

      // Apply the requested sorting order to the Mongoose query.
      // A minus sign (-) indicates descending order.
      this.query = this.query.sort(sortBy);
    } else {
      // Adding a default sorting incase a user did not specify sorting
      this.query = this.query.sort('-createdAt'); // A minus sign (-) indicates descending order (the newest appear first)
    }

    return this;
  }

  limitFields() {
    // NOTE: Field Limiting
    // Check whether the client has requested specific fields in the response.
    if (this.queryString.fields) {
      // Convert comma-separated field names into a space-separated string.
      // Example: name,duration,price becomes name duration price.
      const fields = this.queryString.fields.split(',').join('');

      // Select only the fields requested by the client.
      this.query = this.query.select(fields);
    } else {
      // If no specific fields are requested, return all fields except __v.
      // The minus sign (-) indicates that the specified field should be excluded.
      this.query = this.query.select('-__v');
    }

    return this;
  }

  paginate() {
    // NOTE: Pagination
    const page = this.queryString.page * 1 || 1; //set a default page to 1 if it's not specified
    const limit = this.queryString.limit * 1 || 100;
    const skipResult = (page - 1) * limit;

    this.query = this.query.skip(skipResult).limit(limit);

    return this;
  }
}

module.exports = APIFeatures;
