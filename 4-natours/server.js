const dotenv = require('dotenv');
const mongoose = require('mongoose');

// Environment variables are global variables that are used to define the enviroment in which the node app is running
// console.log(app.get('env')); //By default NodeJS set the enviroment variable to 'development' environment, the env is actually set by express

// NodeJS also set a bunch of enviroment variable which can accessed through
// console.log(process.env);

// inorder to use the dotenv so as it can read our config.env file and save those variable into environment variable , we do as follow
dotenv.config({ path: './config.env' });
const app = require('./app');

// replace the <db_username> and <db_password> in config.env file with the database username and password
const DB = process.env.DATABASE.replace(
  '<db_username>',
  process.env.DATABASE_USERNAME,
).replace('<db_password>', encodeURIComponent(process.env.DATABASE_PASSWORD)); //the encodeURIComponent() is used when the password contains special characters such as @, /, :, or #

// Connecting to the atlas DB
mongoose
  .connect(DB)
  .then(() => console.log('DB connection successful!'))
  .catch((err) => console.log(`DB connection fail: ${err}`));

// Connecting to local DB
// mongoose
//   .connect(process.env.DATABASE_LOCAL)
//   .then(() => console.log('DB connection successful!'))
//   .catch((err) => console.log(`DB connection fail: ${err}`));

// Starting a server
const { PORT } = process.env;
app.listen(PORT, () => {
  console.log(`App running on port ${PORT}`);
});
