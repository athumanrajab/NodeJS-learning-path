const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please tell us your name'],
  },
  email: {
    type: String,
    required: [true, 'Please provide your email'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email'],
  },
  photo: {
    type: String,
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: 8,
    select: false,
  },
  passwordConfirm: {
    type: String,
    required: [true, 'Please confirm your password'],
    validate: {
      // This only work on create and save, not in findOneAndUpdate
      validator: function (doc) {
        return doc === this.password;
      },
      message: 'Passwords are not the same',
    },
  },
  passwordChangedAt: Date,
});

// ============================================================================
// PASSWORD ENCRYPTION MIDDLEWARE (Pre-Save Document Hook)
// Runs automatically between receiving the user data and saving it to MongoDB.
// Hashes plain-text passwords using bcryptjs before persistence and removes
// passwordConfirm so it is only used for validation and never stored in the DB.
// ============================================================================
userSchema.pre('save', async function () {
  // Skip hashing if the password field wasn't modified (e.g., when updating only name or email)
  if (!this.isModified('password')) return;

  // Hash the password asynchronously with a salt/cost factor of 12 (strong security vs. speed balance)
  this.password = await bcrypt.hash(this.password, 12);

  // Clear passwordConfirm after validation succeeds so it is not persisted to MongoDB
  this.passwordConfirm = undefined;
});

// ============================================================================
// INSTANCE METHOD: correctPassword
// Instance methods are attached to schema.methods and become available on every
// individual document returned from the User collection (e.g., user.correctPassword()).
// Compares the plain-text login password against the hashed password stored in MongoDB.
// ============================================================================
userSchema.methods.correctPassword = async function (
  candidatePassword,
  userPassword,
) {
  // Note: Inside instance methods, 'this' points to the current document—however,
  // because password has select: false in the schema, this.password is undefined,
  // so we explicitly pass userPassword as an argument.
  // Returns a Promise that resolves to true if the passwords match, or false otherwise.
  return await bcrypt.compare(candidatePassword, userPassword);
};

// ============================================================================
// INSTANCE METHOD: changePasswordAfter
// Checks whether the user changed their password AFTER a specific JWT was issued.
// Used inside the protect() middleware to invalidate older tokens if a password
// was reset or compromised.
// Returns true if password was changed after token creation (token invalid),
// or false if the token is still valid.
// ============================================================================
userSchema.methods.changePasswordAfter = function (JWTTimestamp) {
  // Only run this check if the user has ever changed their password
  if (this.passwordChangedAt) {
    // Convert passwordChangedAt (Date in milliseconds) into Unix timestamp (seconds, base 10)
    // so it matches the format of JWT's 'iat' (issued-at) timestamp
    const changedTimestamp = parseInt(
      this.passwordChangedAt.getTime() / 1000,
      10,
    );

    // If the token was issued BEFORE the password change, return true (token is invalid)
    return JWTTimestamp < changedTimestamp;
  }

  // False means the password was NOT changed after the token was issued
  return false;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
