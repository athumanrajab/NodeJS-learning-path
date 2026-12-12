const Tour = require('../models/tourModel');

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

// TODO: Implementing GET all tours functionality
exports.getAllTours = async (req, res) => {
  try {
    // NOTE: Basic Filtering

    // Create a shallow copy of req.query so we can separate filtering conditions
    // from other query parameters used for sorting, pagination, and field limiting.
    const queryObj = { ...req.query };

    // These parameters are not filtering conditions, so exclude them from queryObj.
    const excludedFields = ['page', 'sort', 'limit', 'fields'];

    // Loop through excludedFields and delete each corresponding property from queryObj.
    excludedFields.forEach((field) => delete queryObj[field]);

    // NOTE: Advanced Filtering

    // Convert queryObj into a JSON string so we can modify the comparison operators.
    let queryString = JSON.stringify(queryObj);

    // Replace comparison operators with their corresponding MongoDB operators.
    // For example, gte becomes $gte, gt becomes $gt, lte becomes $lte, and lt becomes $lt.
    queryString = queryString.replace(
      /\b(gte|gt|lte|lt)\b/,
      (match) => `$${match}`,
    );

    // Convert the modified JSON string back into a JavaScript object.
    const finalQuery = JSON.parse(queryString);

    // NOTE: Execute the Query

    // Build the Mongoose query using the filtering conditions.
    // This returns a Mongoose Query object that can be further modified
    // with sorting, field selection, and pagination before execution.
    let query = Tour.find(finalQuery);

    // NOTE: Sorting
    // Check whether the client has provided a sorting parameter.
    // if (req.query.sort) {
    //   // Convert comma-separated sorting fields into a space-separated string.
    //   // Example: price,rating becomes price rating.
    //   const sortBy = req.query.sort.split(',').join(' ');

    //   // Apply the requested sorting order to the Mongoose query.
    //   // A minus sign (-) indicates descending order.
    //   query = query.sort(sortBy);
    // } else {
    //   // Adding a default sorting incase a user did not specify sorting
    //   query = query.sort('-createdAt'); // A minus sign (-) indicates descending order (the newest appear first)
    // }

    // NOTE: Field Limiting
    // Check whether the client has requested specific fields in the response.
    if (req.query.fields) {
      // Convert comma-separated field names into a space-separated string.
      // Example: name,duration,price becomes name duration price.
      const fields = req.query.fields.split(',').join(' ');

      // Select only the fields requested by the client.
      query = query.select(fields);
    } else {
      // If no specific fields are requested, return all fields except __v.
      // The minus sign (-) indicates that the specified field should be excluded.
      query = query.select('-__v');
    }

    // NOTE: Pagination
    const page = req.query.page * 1 || 1; //set a default page to 1 if it's not specified
    const limit = req.query.limit * 1 || 100;
    const skipResult = (page - 1) * limit;

    query = query.skip(skipResult).limit(limit);

    if (req.query.page) {
      const numTours = await Tour.countDocuments();
      if (skipResult >= numTours) throw new Error('This page does not exist');
    }

    // NOTE: Execute the query and wait for the matching tour documents.
    const tours = await query;

    // Sending back the response to the client in json, but also format it using jsend specification
    res.status(200).json({
      status: 'success',
      requestedAt: req.requestTime,
      results: tours.length,
      data: {
        tours,
      },
    });
  } catch (err) {
    res.status(404).json({
      status: 'fail',
      message: err,
    });
  }
};

// TODO: Implementing GET tour by id functionality
exports.getTour = async (req, res) => {
  try {
    const tour = await Tour.findById(req.params.id);
    res.status(200).json({
      status: 'success',
      data: {
        tour,
      },
    });
  } catch (err) {
    res.status(404).json({
      status: 'fail',
      message: err,
    });
  }
};

// TODO: Implementing CREATING new tour functionality
exports.createTour = async (req, res) => {
  try {
    //use to Model.create() to insert a new document
    const newTour = await Tour.create(req.body);

    res.status(201).json({
      status: 'success',
      data: {
        tour: newTour,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: 'fail',
      message: error,
    });
  }
};

// TODO: Implementing UPDATING tour functionality
exports.updateTour = async (req, res) => {
  try {
    const tour = await Tour.findByIdAndUpdate(req.params.id, req.body, {
      new: true, //tells Mongoose to return the updated document instead.
      runValidators: true, //instructs Mongoose to run the applicable schema validators against the updated fields.
    });

    res.status(200).json({
      status: 'success',
      data: {
        tour,
      },
    });
  } catch (error) {
    res.status(404).json({
      status: 'fail',
      message: error,
    });
  }
};

// TODO: Implementing DELETING tour functionality
exports.deleteTour = async (req, res) => {
  try {
    await Tour.findByIdAndDelete(req.params.id);
    res.status(204).json({
      status: 'success',
      data: null,
    });
  } catch (error) {
    res.status(404).json({
      status: 'fail',
      message: error,
    });
  }
};
