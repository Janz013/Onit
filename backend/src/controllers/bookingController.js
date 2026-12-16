const svc = require('../services/bookingService');
const { ok, created } = require('../utils/respond');
const s = require('../utils/serializers');

const LOOKUP_MESSAGE = 'If the reference number and email match a reservation, we sent a private link to that email address.';

module.exports = {
  async create(req, res) {
    const { booking, guestToken, duplicate } = await svc.createBooking(req.data, { idempotencyKey: req.data['idempotency-key'] });
    const data = { booking: s.booking(booking), guestAccessToken: guestToken };
    if (duplicate) return ok(res, data, { message: 'Reservation already submitted' });
    created(res, data, { message: 'Reservation submitted' });
  },

  async trackGet(req, res) {
    ok(res, s.booking(await svc.getByGuestToken(req.data.referenceNo, req.data['x-booking-token'])));
  },

  async trackCancel(req, res) {
    const b = await svc.cancelByGuest(req.data.referenceNo, req.data['x-booking-token'], req.data.reason);
    ok(res, s.booking(b), { message: 'Reservation cancelled' });
  },

  async lookup(req, res) {
    await svc.requestGuestLink(req.data.referenceNo, req.data.email);
    ok(res, null, { message: LOOKUP_MESSAGE });
  },
};
