const { body, header, param, query } = require('express-validator');
const c = require('./common');

const reference = (loc = param, field = 'referenceNo') =>
  loc(field).trim().toUpperCase().matches(/^[A-Z0-9]{2,10}-[A-Z0-9-]{4,24}$/).withMessage('Enter a valid reference number');

const create = [
  header('idempotency-key').isString().trim().matches(/^[A-Za-z0-9_-]{8,64}$/).withMessage('Missing or invalid Idempotency-Key header'),
  body('scheduleId').isInt({ min: 1 }).withMessage('Please choose a schedule').toInt(),
  body('numTravelers').isInt({ min: 1, max: 50 }).withMessage('Number of travelers must be between 1 and 50').toInt(),
  body('travelers').isArray({ min: 1, max: 50 }).withMessage('Please enter the traveler details'),
  body('travelers.*.fullName').isString().trim().notEmpty().withMessage('Traveler name is required').bail().isLength({ max: 200 }),
  body('travelers.*.guestType').optional().isIn(['ADULT', 'CHILD', 'INFANT']),
  c.dateYmd('travelers.*.birthDate', 'Birth date').optional({ values: 'falsy' }),
  body('travelers.*.gender').optional({ values: 'falsy' }).isString().trim().isLength({ max: 20 }),
  body('travelers.*.nationality').optional({ values: 'falsy' }).isString().trim().isLength({ max: 100 }),
  // Contact is required for guests; logged-in customers default to their profile (checked in the service).
  body('contact').optional().isObject(),
  body('contact.name').optional({ values: 'falsy' }).isString().trim().isLength({ max: 200 }),
  c.email('contact.email').optional({ values: 'falsy' }),
  c.phone('contact.phone').optional({ values: 'falsy' }),
  c.optionalText('specialRequests', 1000),
];

module.exports = {
  reference,
  create,
  listMine: [...c.pageQuery, query('status').optional().isIn(['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED']), query('scope').optional().isIn(['upcoming', 'past'])],
  mine: [reference()],
  cancel: [reference(), c.optionalText('reason', 500)],
  trackGet: [reference(), header('x-booking-token').isString().trim().isLength({ min: 20, max: 200 }).withMessage('Missing access token')],
  trackCancel: [reference(), header('x-booking-token').isString().trim().isLength({ min: 20, max: 200 }).withMessage('Missing access token'), c.optionalText('reason', 500)],
  lookup: [reference(body), c.email()],
};
