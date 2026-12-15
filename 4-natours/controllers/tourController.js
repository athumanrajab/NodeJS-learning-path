const Tour = require('../models/tourModel');
const APIFeatures = require('../utils/apiFeatures');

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
    // NOTE: Execute the query and wait for the matching tour documents.
    const features = new APIFeatures(Tour.find(), req.query)
      .filter()
      .sort()
      .limitFields()
      .paginate();
    const tours = await features.query;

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

// TODO: Aggregation
exports.getTourStats = async (req, res) => {
  try {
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
  } catch (error) {
    res.status(404).json({
      status: 'fail',
      message: error,
    });
  }
};

exports.getMonthlyPlan = async (req, res) => {
  try {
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
  } catch (err) {
    res.status(404).json({
      status: 'fail',
      message: err,
    });
  }
};
