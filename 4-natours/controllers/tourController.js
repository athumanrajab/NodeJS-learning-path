const fs = require('fs');

//Read tours-simple.json in synchronize way
const tours = JSON.parse(
  fs.readFileSync(`${__dirname}/../dev-data/data/tours-simple.json`),
);

// TODO: Implementing a function that will check the id if it's valid
// This will be used as the param middleware so it has to accept 4 argument, the "val" argument is the value of the parameter
exports.checkID = (req, res, next, val) => {
  // console.log(`The ID: ${val}`);
  // TRICK: 1.Adding a simple error handling mechanism incase a person enter id that exceed our total number of tours in tours-simple.json
  if (+req.params.id > tours.length) {
    return res.status(404).send({
      status: 'fail',
      message: 'Invalid ID',
    });
  }

  next();
};

// TODO: Implementing function that will check for the name and price property of body before creating a new tour
exports.checkBody = (req, res, next) => {
  console.log(req.body.name);
  console.log(req.body.price);

  if (!req.body.name || !req.body.price) {
    return res.status(400).json({
      status: 'fail',
      message: 'The body must contain name and the price property',
    });
  }

  next();
};

// TODO: Implementing GET all tours functionality
exports.getAllTours = (req, res) => {
  // Sending back the response to the client in json, but also format it using jsend specification
  res.status(200).json({
    status: 'success',
    requestedAt: req.requestTime,
    results: tours.length,
    data: {
      tours,
    },
  });
};

// TODO: Implementing GET tour by id functionality
exports.getTour = (req, res) => {
  // Convert the id variable in req.params into a number (because once it's a string)
  const id = +req.params.id;

  // Use the find method to retrieve an element in array that match the specified id in the req.params
  const tour = tours.find((entry) => entry.id === id);

  res.status(200).json({
    status: 'success',
    results: tours.length,
    data: {
      tour,
    },
  });
};

// TODO: Implementing CREATING new tour functionality
exports.createTour = (req, res) => {
  // console.log(req.body);
  const newID = tours[tours.length - 1].id + 1;
  const newTour = Object.assign({ id: newID }, req.body);

  // Push the new tour to the created tours arrays
  tours.push(newTour);

  fs.writeFile(
    `${__dirname}/dev-data/data/tours-simple.json`,
    JSON.stringify(tours), //JSON.stringify() is used to convert the javascript object to JSON string
    (err) => {
      res.status(201).json({
        status: 'success',
        data: {
          tour: newTour,
        },
      });
    },
  );
};

// TODO: Implementing UPDATING tour functionality
exports.updateTour = (req, res) => {
  res.status(200).json({
    status: 'success',
    data: {
      tour: '<Updated tour here...>',
    },
  });
};

// TODO: Implementing DELETING tour functionality
exports.deleteTour = (req, res) => {
  res.status(204).json({
    status: 'success',
    data: null,
  });
};
