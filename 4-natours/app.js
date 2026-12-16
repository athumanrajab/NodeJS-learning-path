const express = require('express');
const morgan = require('morgan');

const AppError = require('./utils/appError');
const globalError = require('./controllers/errorController');
const tourRouter = require('./routes/tourRoutes');
const userRouter = require('./routes/userRoutes');

const app = express();

// Configure Express to parse nested query parameters using bracket notation,
// e.g. duration[gte]=5 becomes { duration: { gte: '5' } }.
app.set('query parser', 'extended');

// NOTE: MIDDLEWARE
// Using the enviromental varible so as the morgan middleware would only work(logging) when we're working in development varible
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}
app.use(express.json()); //It gives an access to the request body (req.body)
app.use(express.static(`${__dirname}/public`)); //Serving static file from a folder, you can access it on the browser through http://127.0.0.1:3000/overview.html

// NOTE: ROUTES
// Mounting routers to the specific resources
app.use('/api/v1/tours', tourRouter);
app.use('/api/v1/users', userRouter);

// Handle all undefined routes (404 Not Found) for every HTTP method
app.use((req, res, next) => {
  // res.status(404).json({
  //   status: 'fail',
  //   message: `Can't find ${req.originalUrl} on this server!`,
  // });
  // Response is finished here — do NOT call next()

  // For global error handling
  // const err = new Error(`Can't find ${req.originalUrl} on this server!`);
  // err.status = 'fail';
  // err.statusCode = 404;

  // Then after we have to pass the err as argument inside the next(err), anything that is passed inside next() will be treated as the err
  // next(err);

  // Create a 404 AppError and pass it to next() so Express skips straight to the global error handler
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// NOTE: Implementing a global error handling middleware
// Inorder to create a global error handling middleware we have to pass four argument in the app.use(), where by the first argument should be err,req,res,next
// An express will automatically recognize as the error handling middleware, and therefore only call it when there is an error
app.use(globalError);

module.exports = app;
