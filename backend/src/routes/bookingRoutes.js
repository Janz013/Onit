const { Router } = require('express');
const ctrl = require('../controllers/bookingController');
const v = require('../validators/booking');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth } = require('../middleware/authenticate');
const { authorize } = require('../middleware/authorize');
const { bookingLimiter, lookupLimiter, trackLimiter } = require('../middleware/rateLimiters');

const r = Router();
const customer = [authenticate, authorize('CUSTOMER', 'ADMIN', 'STAFF')];

// Registered OR guest (login optional).
r.post('/', bookingLimiter, optionalAuth, validate(v.create), ctrl.create);

// Registered customers: always scoped to req.user.
r.get('/mine', ...customer, validate(v.listMine), ctrl.listMine);
r.get('/mine/:referenceNo', ...customer, validate(v.mine), ctrl.getMine);
r.post('/mine/:referenceNo/cancel', ...customer, validate(v.cancel), ctrl.cancelMine);

// Guests: reference + private token (X-Booking-Token header).
r.post('/track/lookup', lookupLimiter, validate(v.lookup), ctrl.lookup);
r.get('/track/:referenceNo', trackLimiter, validate(v.trackGet), ctrl.trackGet);
r.post('/track/:referenceNo/cancel', trackLimiter, validate(v.trackCancel), ctrl.trackCancel);

module.exports = r;
