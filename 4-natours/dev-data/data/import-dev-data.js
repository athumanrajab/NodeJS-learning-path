/*
  This script imports sample tours, users, and reviews into MongoDB or deletes
  their existing documents.

  Usage (run from the project root directory):

    Import data:  node dev-data/data/import-dev-data.js --import
    Delete data:  node dev-data/data/import-dev-data.js --delete

  Note: The script connects to MongoDB using credentials defined in config.env.
  The --delete command removes all tour, user, and review documents.
*/

const fs = require('fs');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const Tour = require('../../models/tourModel');
const User = require('../../models/userModel');
const Review = require('../../models/reviewModel');

dotenv.config({ path: './config.env' });

// replace the <db_username> and <db_password> in config.env file with the database username and password
const DB = process.env.DATABASE.replace(
  '<db_username>',
  process.env.DATABASE_USERNAME,
).replace('<db_password>', encodeURIComponent(process.env.DATABASE_PASSWORD)); //the encodeURIComponent() is used when the password contains special characters such as @, /, :, or #

// NOTE: Connecting to the atlas DB
mongoose
  .connect(DB)
  .then(() => console.log('DB connection successful!'))
  .catch((err) => console.log(`DB connection fail: ${err}`));

// NOTE: Read the json file
const tours = JSON.parse(fs.readFileSync(`${__dirname}/tours.json`, 'utf-8'));
const users = JSON.parse(fs.readFileSync(`${__dirname}/users.json`, 'utf-8'));
const reviews = JSON.parse(
  fs.readFileSync(`${__dirname}/reviews.json`, 'utf-8'),
);

// Import parent records first so review references can point to existing tours and users.
const importData = async () => {
  try {
    await Tour.create(tours);
    await User.create(users);
    await Review.create(reviews);
    console.log('Data successfully loaded!');
  } catch (error) {
    console.log(error);
  }
  process.exit();
};

// Clear all three collections so the development dataset can be reset.
const deleteData = async () => {
  try {
    await Tour.deleteMany();
    await User.deleteMany();
    await Review.deleteMany();
    console.log('Data successfully deleted!');
  } catch (error) {
    console.log(error);
  }
  process.exit();
};

// NOTE: process.argv is an array containing command-line arguments.
// process.argv[0] = Path to the Node.js executable.
// process.argv[1] = Path to the JavaScript file being executed.
// process.argv[2] = The custom argument passed from the terminal.

// If the third argument is 'import', execute importData() to insert data.
// If the third argument is 'delete', execute deleteData() to delete all data.
if (process.argv[2] === '--import') {
  importData();
} else if (process.argv[2] === '--delete') {
  deleteData();
}

// Displays all command-line arguments passed to the Node.js process.
// console.log(process.argv);

/*
Example:
node dev-data/data/import-dev-data.js import

process.argv:
[
  '/home/purcell/.nvm/versions/node/v24.19.0/bin/node',
  '/home/purcell/HomeBase/CodeLab/NodeJS-learning-path/4-natours/dev-data/data/import-dev-data.js',
  'import'
]
*/
