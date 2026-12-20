const crypto = require('crypto');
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
  role: {
    type: String,
    enum: ['user', 'guide', 'lead-guide', 'admin'],
    default: 'user',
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
  passwordResetToken: String,
  passwordResetExpires: Date,
  active: {
    type: Boolean,
    default: true,
    select: false,
  },
});

// ============================================================================
// TODO: PASSWORD ENCRYPTION MIDDLEWARE (Pre-Save Document Hook)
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
// TODO: PASSWORD CHANGE TIMESTAMP MIDDLEWARE (Pre-Save Document Hook)
// Automatically updates passwordChangedAt whenever an existing user modifies
// their password (e.g., via resetPassword or updatePassword).
// Note: Mongoose 9 no longer uses next() in middleware — returning early exits cleanly.
// ============================================================================
userSchema.pre('save', function () {
  // Skip if password was NOT modified, OR if this is a brand-new user signing up (this.isNew)
  if (!this.isModified('password') || this.isNew) return;

  // Subtract 1 second (1000 ms) so passwordChangedAt is guaranteed to be slightly
  // earlier than the new JWT's 'iat' timestamp (preventing race conditions where
  // saving to MongoDB finishes slightly after jwt.sign() runs)
  this.passwordChangedAt = Date.now() - 1000;
});

// ============================================================================
// TODO: QUERY MIDDLEWARE: Filter Out Inactive Users
// Runs automatically before any query starting with 'find' (find, findOne,
// findById, findOneAndUpdate, findOneAndDelete, etc.).
// Ensures soft-deleted accounts (active: false) are excluded from all queries.
// ============================================================================
userSchema.pre(/^find/, function () {
  // 'this' points to the current Mongoose Query object.
  // Use { $ne: false } instead of true so older users without an explicit 'active'
  // field in MongoDB are still returned.
  this.find({ active: mongoose.trusted({ $ne: false }) });
});

// ============================================================================
// TODO: INSTANCE METHOD: correctPassword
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
// TODO: INSTANCE METHOD: changePasswordAfter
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

// ============================================================================
// TODO: INSTANCE METHOD: createPasswordResetToken
// Generates a temporary, single-use random token for resetting a forgotten password.
// Security best practice:
//   - Sends the plain-text token to the user's email
//   - Stores ONLY the SHA-256 hashed version in MongoDB (just like passwords)
//     so an attacker with database read access cannot hijack accounts
//   - Sets a 10-minute expiration window
// ============================================================================
userSchema.methods.createPasswordResetToken = function () {
  // 1. Generate a cryptographically strong 32-byte random string (64 hex characters)
  const resetToken = crypto.randomBytes(32).toString('hex');

  // 2. Hash the token with SHA-256 and store it on the user document in MongoDB
  // (Uses fast SHA-256 instead of bcrypt because a 32-byte random token cannot be brute-forced)
  this.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  // 3. Set token expiration to 10 minutes from now (10 min * 60 sec * 1000 ms)
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000;

  // 4. Return the unencrypted plain-text token so it can be emailed to the user
  return resetToken;
};

const User = mongoose.model('User', userSchema);

module.exports = User;
