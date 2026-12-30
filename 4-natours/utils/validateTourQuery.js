const { z } = require('zod');
const AppError = require('./appError');

// ============================================================================
// TODO: ZOD QUERY VALIDATION MIDDLEWARE: validateTourQuery
// Replaces legacy packages (express-mongo-sanitize & hpp) for GET /tours by
// strictly whitelisting allowed query parameters, comparison operators, and
// data types. Prevents NoSQL injection (e.g., ?difficulty[$ne]=easy) and
// HTTP Parameter Pollution (e.g., ?sort=duration&sort=price becomes an array,
// which z.string() automatically rejects).
// ============================================================================

// Reusable regex helpers for URL query strings (since req.query values arrive as strings)
const numericString = z.string().regex(/^-?\d+(?:\.\d+)?$/); // Matches integers or decimals (e.g., '5', '4.5', '-10')
const positiveIntString = z.string().regex(/^[1-9]\d*$/); // Matches positive whole numbers >= 1 (e.g., '1', '10')

// Whitelist range operators shared by numeric tour filters.
const comparisonFilter = z
  .object({
    gte: numericString.optional(),
    gt: numericString.optional(),
    lte: numericString.optional(),
    lt: numericString.optional(),
  })
  .strict();

// Define the exact shape of permitted query parameters on GET /api/v1/tours
const tourQuerySchema = z
  .object({
    // Pagination parameters (must be positive integer strings)
    page: positiveIntString.optional(),
    limit: positiveIntString.optional(),

    // Sorting and field limiting (z.string() automatically rejects duplicate array params like ?sort=a&sort=b)
    sort: z.string().optional(),
    fields: z.string().optional(),

    // Exact enum match blocks operator injection like ?difficulty[$gt]=
    difficulty: z.enum(['easy', 'medium', 'difficult']).optional(),

    // Nested comparison object (e.g., ?duration[gte]=5) — .strict() blocks unknown operators like $where
    duration: comparisonFilter.optional(),

    // Accept either an exact numeric value or a range filter.
    price: z.union([numericString, comparisonFilter]).optional(),

    // Support the same exact and range filtering for average ratings.
    ratingsAverage: z.union([numericString, comparisonFilter]).optional(),
  })
  // Reject any unrecognized query parameter names not defined in this schema
  .strict();

// Express middleware to validate req.query and attach sanitized output to req.validatedQuery
// (Avoids mutating Express 5's read-only req.query getter)
const validateTourQuery = (req, res, next) => {
  const result = tourQuerySchema.safeParse(req.query);

  // Format all validation failures into a single 400 Bad Request operational error
  if (!result.success) {
    return next(
      new AppError(
        `Invalid query parameters: ${result.error.issues.map((issue) => issue.message).join('; ')}`,
        400,
      ),
    );
  }

  // Store the validated, type-safe query object on req for downstream controllers/APIFeatures
  req.validatedQuery = result.data;
  next();
};

module.exports = validateTourQuery;
