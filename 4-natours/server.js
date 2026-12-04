const dotenv = require('dotenv');

// inorder to use the dotenv so as it can read our config.env file and save those variable into environment variable , we do as follow
dotenv.config({ path: './config.env' });

const app = require('./app');

// Environment variables are global variables that are used to define the enviroment in which the node app is running
// console.log(app.get('env')); //By default NodeJS set the enviroment variable to 'development' environment, the env is actually set by express

// NodeJS also set a bunch of enviroment variable which can accessed through
// console.log(process.env);

// Starting a server
const { PORT } = process.env;
app.listen(PORT, () => {
  console.log(`App running on port ${PORT}`);
});
