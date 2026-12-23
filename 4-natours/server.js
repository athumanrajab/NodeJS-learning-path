const dotenv = require('dotenv');
const mongoose = require('mongoose');
const path = require('path');

// ============================================================================
// UNCAUGHT EXCEPTION HANDLER (Synchronous Safety Net)
// Listens for synchronous programming errors that were never caught in a try-catch
// block (e.g., referencing an undefined variable).
// Must be placed at the VERY TOP before requiring './app' so it catches errors
// occurring anywhere in our application code.
// ============================================================================
process.on('uncaughtException', (err) => {
  console.log('❌️❌️❌️...UNCAUGHT EXCEPTION! Shutting down...❌️❌️❌️');

  console.log(`Error name: ${err.name}`);
  console.log(`Error message: ${err.message}`);

  // Exit immediately because an uncaught synchronous exception leaves Node in an unclean state
  process.exit(1);
});

// ----------------------------------------------------------------------------
// ENVIRONMENT CONFIGURATION
// Environment variables define the settings and mode ('development' vs 'production')
// in which our Node.js app runs.
// ----------------------------------------------------------------------------

// Load variables from config.env and attach them to Node's global process.env object
// (Must run BEFORE requiring './app' so all route/middleware files can access process.env)
dotenv.config({ path: path.join(__dirname, 'config.env') });

const requiredEnvVars = [
  'DATABASE',
  'DATABASE_USERNAME',
  'DATABASE_PASSWORD',
  'PORT',
];
const missingEnvVars = requiredEnvVars.filter((key) => !process.env[key]);

if (missingEnvVars.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missingEnvVars.join(', ')}. Create config.env from config.env.example and fill in your values.`,
  );
}

const app = require('./app');

// ----------------------------------------------------------------------------
// DATABASE CONNECTION (MongoDB Atlas)
// ----------------------------------------------------------------------------

// Inject the actual database username and URL-encoded password into the connection string
// (encodeURIComponent safely escapes special characters like @, /, :, or # in passwords)
const DB = process.env.DATABASE.replace(
  '<db_username>',
  process.env.DATABASE_USERNAME,
).replace('<db_password>', encodeURIComponent(process.env.DATABASE_PASSWORD));

// Connect Mongoose to the remote MongoDB Atlas cluster
mongoose.connect(DB).then(() => console.log('DB connection successful!'));

/*
// Alternative: Connect to a local MongoDB instance during offline development
mongoose
  .connect(process.env.DATABASE_LOCAL)
  .then(() => console.log('DB connection successful!'))
  .catch((err) => console.log(`DB connection fail: ${err}`));
*/

// ----------------------------------------------------------------------------
// START EXPRESS SERVER
// ----------------------------------------------------------------------------
const { PORT } = process.env;
const server = app.listen(PORT, () => {
  console.log(`App running on port ${PORT}`);
});

// ============================================================================
// UNHANDLED PROMISE REJECTION HANDLER (Asynchronous Safety Net)
// Listens for the global 'unhandledRejection' event on Node's process object.
// Catches any rejected Promise that was not handled with .catch() or try-catch
// outside Express (e.g., failed MongoDB database connection at startup).
// ============================================================================
process.on('unhandledRejection', (err) => {
  console.log('❌️❌️❌️...UNHANDLED REJECTION! Shutting down...❌️❌️❌️');

  console.log(`Error name: ${err.name}`);
  console.log(`Error message: ${err.message}`);

  // Gracefully close the HTTP server first so pending requests can finish before exiting
  server.close(() => {
    // Exit the Node.js process with failure code (1 = uncaught fatal error, 0 = clean exit)
    process.exit(1);
  });
});
