const { validationResult, matchedData } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Run express-validator chains, then expose ONLY validated + sanitized fields as `req.data`
 * (body, query and params merged). Express 5's req.query is read-only, so controllers must
 * read from req.data, which also acts as a whitelist: unknown fields never reach services.
 */
const validate = (chains) => [
  ...chains,
  (req, _res, next) => {
    const result = validationResult(req);
    if (!result.isEmpty()) {
      const errors = result.array({ onlyFirstError: true }).map((e) => ({ field: e.path, message: e.msg }));
      throw ApiError.unprocessable('Please check the highlighted fields', errors);
    }
    req.data = matchedData(req, { includeOptionals: false });
    next();
  },
];

module.exports = validate;
