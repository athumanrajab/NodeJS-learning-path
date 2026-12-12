const express = require('express');
const morgan = require('morgan');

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

module.exports = app;
