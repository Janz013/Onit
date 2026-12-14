/**
 * Reservations: creation (registered + guest), status machine, cancellation policy, guest tracking.
 * See docs/ARCHITECTURE.md §3. All seat changes happen inside transactions with guarded UPDATEs.
 */
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const s = require('../utils/serializers');
const { D } = require('../utils/money');
const { today, daysBetween } = require('../utils/dates');
const { randomToken, sha256, safeEqualHex } = require('../utils/tokens');
const { generateReferenceNo } = require('../utils/referenceNo');
const { paginate, pageMeta } = require('../utils/pagination');
const emailService = require('./emailService');
const notify = require('./notificationService');
const activity = require('./activityLogService');

/** What a customer/guest sees on their reservation page. */
const OWNER_INCLUDE = {
  tourPackage: { include: { destination: { select: { name: true, slug: true } } } },
  schedule: true,
  guests: { orderBy: [{ isLead: 'desc' }, { id: 'asc' }] },
  payments: { orderBy: { paymentDate: 'asc' } },
  statusHistory: { orderBy: { createdAt: 'asc' } },
  review: { select: { id: true } },
};

const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED'];

/** Allowed transitions. Anything not listed is refused. */
const TRANSITIONS = {
  PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED', 'COMPLETED'],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
};

const isUniqueOn = (err, column) =>
  err?.code === 'P2002' && String(Array.isArray(err.meta?.target) ? err.meta.target.join(',') : err.meta?.target).includes(column);

// ───────────────────────────── Create ─────────────────────────────

function resolveContact(user, contact = {}) {
  const c = {
    name: contact.name || (user ? `${user.firstName} ${user.lastName}` : ''),
    email: (contact.email || user?.email || '').toLowerCase(),
    phone: contact.phone || user?.phone || '',
  };
  const missing = [];
  if (!c.name) missing.push({ field: 'contact.name', message: 'Full name is required' });
  if (!c.email) missing.push({ field: 'contact.email', message: 'Email is required' });
  if (!c.phone) missing.push({ field: 'contact.phone', message: 'Contact number is required' });
  if (missing.length) throw ApiError.unprocessable('Please complete your contact details', missing);
  return c;
}

/** Same request sent twice (double click, retry): return the first booking instead of a new one. */
async function replayIdempotent(existing, { user, contactEmail }) {
  const sameOwner = user ? existing.customerId === user.id : existing.customerId === null && existing.contactEmail === contactEmail;
  if (!sameOwner) throw ApiError.conflict('This reservation request was already used. Please reload the page and try again.');
  let guestToken;
  if (!user) {
    // The guest may have lost the first response: issue a fresh link (old one stops working).
    guestToken = randomToken();
    await prisma.booking.update({ where: { id: existing.id }, data: { guestAccessTokenHash: sha256(guestToken) } });
  }
  const booking = await prisma.booking.findUnique({ where: { id: existing.id }, include: OWNER_INCLUDE });
  return { booking, guestToken, duplicate: true };
}

async function insertBooking({ input, user, contact, idempotencyKey, guestTokenHash }) {
  return prisma.$transaction(async (tx) => {
    const schedule = await tx.tourSchedule.findUnique({
      where: { id: input.scheduleId },
      include: { tourPackage: { include: { destination: true, category: true } } },
    });
    const pkg = schedule?.tourPackage;
    if (!schedule || !pkg) throw ApiError.notFound('The selected schedule was not found');
    if (pkg.status !== 'ACTIVE' || pkg.destination.status !== 'ACTIVE' || pkg.category.status !== 'ACTIVE') {
      throw ApiError.unprocessable('This tour is not available for booking');
    }
    if (schedule.status !== 'OPEN') throw ApiError.conflict('This schedule is no longer open for reservations');
    if (schedule.departureDate <= today()) throw ApiError.conflict('This departure date has already passed. Please choose another date.');

    const n = input.numTravelers;
    if (n < pkg.minTravelers) throw ApiError.unprocessable(`This tour needs at least ${pkg.minTravelers} traveler(s)`);
    if (n > pkg.maxTravelersPerBooking) throw ApiError.unprocessable(`A single reservation can have at most ${pkg.maxTravelersPerBooking} travelers`);

    // Atomic, race-safe seat reservation: the row lock serializes concurrent bookings.
    const reserved = await tx.$executeRaw`
      UPDATE tour_schedules
         SET reserved_slots = reserved_slots + ${n}, updated_at = NOW(3)
       WHERE id = ${schedule.id} AND status = 'OPEN' AND reserved_slots + ${n} <= max_capacity`;
    if (reserved === 0) {
      const fresh = await tx.tourSchedule.findUnique({ where: { id: schedule.id }, select: { maxCapacity: true, reservedSlots: true } });
      const left = Math.max(0, fresh.maxCapacity - fresh.reservedSlots);
      throw ApiError.conflict(left ? `Only ${left} slot(s) left on this date` : 'This date is fully booked', { availableSlots: left });
    }

    // Prices are always computed here, never taken from the client.
    const unitPrice = D(schedule.priceOverride ?? pkg.price);
    const totalAmount = unitPrice.mul(n);

    return tx.booking.create({
      data: {
        referenceNo: generateReferenceNo(),
        customerId: user?.id ?? null,
        tourPackageId: pkg.id,
        scheduleId: schedule.id,
        travelDate: schedule.departureDate,
        numTravelers: n,
        unitPrice,
        totalAmount,
        contactName: contact.name,
        contactEmail: contact.email,
        contactPhone: contact.phone,
        specialRequests: input.specialRequests || null,
        guestAccessTokenHash: guestTokenHash,
        idempotencyKey,
        guests: {
          create: input.travelers.map((t, i) => ({
            fullName: t.fullName,
            guestType: t.guestType ?? 'ADULT',
            birthDate: t.birthDate ? new Date(`${t.birthDate}T00:00:00.000Z`) : null,
            gender: t.gender || null,
            nationality: t.nationality || null,
            isLead: i === 0,
          })),
        },
        statusHistory: { create: { fromStatus: null, toStatus: 'PENDING', changedById: user?.id ?? null, remarks: 'Reservation submitted' } },
      },
      include: OWNER_INCLUDE,
    });
  });
}

/**
 * @returns {{ booking, guestToken?: string, duplicate: boolean }}
 */
async function createBooking(input, { user, idempotencyKey }) {
  if (input.travelers.length !== input.numTravelers) {
    throw ApiError.unprocessable('Please enter the details of every traveler', [{ field: 'travelers', message: `Expected ${input.numTravelers} travelers` }]);
  }
  const contact = resolveContact(user, input.contact);

  const existing = await prisma.booking.findUnique({ where: { idempotencyKey } });
  if (existing) return replayIdempotent(existing, { user, contactEmail: contact.email });

  const guestToken = user ? undefined : randomToken();
  const guestTokenHash = guestToken ? sha256(guestToken) : null;

  let booking;
  for (let attempt = 1; ; attempt++) {
    try {
      booking = await insertBooking({ input, user, contact, idempotencyKey, guestTokenHash });
      break;
    } catch (err) {
      if (isUniqueOn(err, 'idempotency')) {
        // A concurrent duplicate won the race; our transaction rolled back (seats included).
        const winner = await prisma.booking.findUnique({ where: { idempotencyKey } });
        return replayIdempotent(winner, { user, contactEmail: contact.email });
      }
      if (isUniqueOn(err, 'reference') && attempt < 5) continue; // extremely rare reference collision
      throw err;
    }
  }

  // After commit: notifications must never roll back a reservation.
  emailService.bookingReceived(booking, { guestToken });
  emailService.adminNewBooking(booking);
  notify.notifyStaff({
    type: 'BOOKING',
    title: 'New reservation',
    message: `${booking.referenceNo}: ${booking.tourPackage.title}, ${booking.numTravelers} traveler(s)${user ? '' : ' (guest)'}`,
    link: `/admin/reservations/${booking.id}`,
  });
  if (user) {
    notify.notifyUser(user.id, {
      type: 'BOOKING',
      title: 'Reservation received',
      message: `We received your reservation ${booking.referenceNo}. We'll let you know once it's confirmed.`,
      link: `/account/bookings/${booking.referenceNo}`,
    });
  }
  return { booking, guestToken, duplicate: false };
}

// ───────────────────────────── Status machine ─────────────────────────────

/**
 * Move a booking from its current status to `to`. Concurrency-safe: the UPDATE only succeeds if the
 * status is still what we read, so two admins can't both act on the same booking.
 * Releases seats on REJECTED/CANCELLED.
 */
async function transition(bookingId, to, { actorId = null, remarks = null, by = 'staff' } = {}) {
  return prisma.$transaction(async (tx) => {
    const b = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!b) throw ApiError.notFound('Reservation not found');
    if (!TRANSITIONS[b.status].includes(to)) {
      throw ApiError.conflict(`A ${b.status.toLowerCase()} reservation cannot be marked as ${to.toLowerCase()}`);
    }
    if (to === 'COMPLETED' && b.travelDate > today()) throw ApiError.conflict('A reservation can only be completed on or after the travel date');
    if (to === 'CONFIRMED' && b.travelDate < today()) throw ApiError.conflict('The travel date has already passed');

    const now = new Date();
    const data = {
      status: to,
      ...(to === 'CONFIRMED' && { confirmedAt: now }),
      ...(to === 'COMPLETED' && { completedAt: now }),
      ...(to === 'CANCELLED' && { cancelledAt: now, cancellationReason: remarks || null }),
      ...(to === 'REJECTED' && { cancellationReason: remarks || null }),
    };
    const { count } = await tx.booking.updateMany({ where: { id: b.id, status: b.status }, data });
    if (count === 0) throw ApiError.conflict('This reservation was just updated by someone else. Please reload.');

    if (to === 'REJECTED' || to === 'CANCELLED') {
      await tx.$executeRaw`
        UPDATE tour_schedules SET reserved_slots = GREATEST(reserved_slots - ${b.numTravelers}, 0), updated_at = NOW(3)
         WHERE id = ${b.scheduleId}`;
    }
    await tx.bookingStatusHistory.create({
      data: { bookingId: b.id, fromStatus: b.status, toStatus: to, changedById: actorId, remarks: remarks || (by === 'staff' ? null : `Cancelled by ${by}`) },
    });
    return tx.booking.findUnique({ where: { id: b.id }, include: OWNER_INCLUDE });
  });
}

function afterStatusChange(booking, { remarks, notifyStaffMessage } = {}) {
  emailService.bookingStatusChanged(booking, { remarks });
  if (booking.customerId) {
    notify.notifyUser(booking.customerId, {
      type: 'BOOKING',
      title: `Reservation ${booking.status.toLowerCase()}`,
      message: `${booking.referenceNo} is now ${booking.status.toLowerCase()}.${remarks ? ` ${remarks}` : ''}`,
      link: `/account/bookings/${booking.referenceNo}`,
    });
  }
  if (notifyStaffMessage) {
    notify.notifyStaff({ type: 'BOOKING', title: 'Reservation cancelled', message: notifyStaffMessage, link: `/admin/reservations/${booking.id}` });
  }
}

/** Staff action from the admin dashboard. */
async function changeStatusByStaff(bookingId, to, { req, remarks }) {
  if (to === 'REJECTED' && !remarks) throw ApiError.unprocessable('Please give a reason for rejecting', [{ field: 'remarks', message: 'Reason is required' }]);
  const booking = await transition(bookingId, to, { actorId: req.user.id, remarks });
  await activity.log(req, `BOOKING_${to}`, 'Booking', booking.id, { referenceNo: booking.referenceNo, remarks: remarks || undefined });
  afterStatusChange(booking, { remarks });
  return booking;
}

/** Cancellation policy for customers/guests (staff can always cancel active bookings). */
function assertCustomerCanCancel(b) {
  const t = today();
  if (!ACTIVE_STATUSES.includes(b.status)) throw ApiError.conflict(`This reservation is already ${b.status.toLowerCase()}`);
  if (b.travelDate <= t) throw ApiError.conflict('This reservation can no longer be cancelled online. Please contact us.');
  if (b.status === 'CONFIRMED') {
    const cutoff = b.tourPackage.cancellationCutoffDays;
    if (daysBetween(t, b.travelDate) < cutoff) {
      throw ApiError.conflict(`Confirmed reservations can only be cancelled online up to ${cutoff} day(s) before the tour. Please contact us.`);
    }
  }
}

async function cancelByOwner(b, { reason, actorId, by }) {
  assertCustomerCanCancel(b);
  const booking = await transition(b.id, 'CANCELLED', { actorId, remarks: reason || null, by });
  afterStatusChange(booking, {
    remarks: reason,
    notifyStaffMessage: `${booking.referenceNo} was cancelled by the ${by}${reason ? `: ${reason}` : ''}`,
  });
  return booking;
}

// ───────────────────────────── Registered customers ─────────────────────────────

async function listMine(userId, q) {
  const pg = paginate(q, 10);
  const where = {
    customerId: userId,
    ...(q.status && { status: q.status }),
    ...(q.scope === 'upcoming' && { status: { in: ACTIVE_STATUSES }, travelDate: { gte: today() } }),
    ...(q.scope === 'past' && { OR: [{ travelDate: { lt: today() } }, { status: { in: ['COMPLETED', 'CANCELLED', 'REJECTED'] } }] }),
  };
  const [rows, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: { tourPackage: { include: { destination: { select: { name: true, slug: true } } } }, schedule: true, review: { select: { id: true } } },
      orderBy: [{ travelDate: q.scope === 'past' ? 'desc' : 'asc' }, { createdAt: 'desc' }],
      skip: pg.skip,
      take: pg.take,
    }),
    prisma.booking.count({ where }),
  ]);
  return { items: rows.map((b) => s.booking(b)), meta: pageMeta(pg, total) };
}

/** Ownership enforced in the query itself: another customer's reference is simply "not found". */
async function getMine(userId, referenceNo) {
  const b = await prisma.booking.findFirst({ where: { referenceNo, customerId: userId }, include: OWNER_INCLUDE });
  if (!b) throw ApiError.notFound('Reservation not found');
  return b;
}

async function cancelMine(user, referenceNo, reason) {
  const b = await getMine(user.id, referenceNo);
  return cancelByOwner(b, { reason, actorId: user.id, by: 'customer' });
}

// ───────────────────────────── Guests ─────────────────────────────

/** Guest access: reference + token from the emailed link. Same 404 for wrong ref or wrong token. */
async function getByGuestToken(referenceNo, token) {
  const b = await prisma.booking.findFirst({ where: { referenceNo, customerId: null }, include: OWNER_INCLUDE });
  if (!b || !b.guestAccessTokenHash || !token || !safeEqualHex(sha256(token), b.guestAccessTokenHash)) {
    throw ApiError.notFound('Reservation not found, or the link has expired. Request a new link below.');
  }
  return b;
}

async function cancelByGuest(referenceNo, token, reason) {
  const b = await getByGuestToken(referenceNo, token);
  return cancelByOwner(b, { reason, actorId: null, by: 'guest' });
}

/**
 * "Find my reservation". Never reveals whether the booking exists: the caller always gets the
 * same message. If ref + email match, a fresh private link is emailed (old links stop working).
 */
async function requestGuestLink(referenceNo, email) {
  const b = await prisma.booking.findFirst({ where: { referenceNo, contactEmail: email }, include: { tourPackage: true } });
  if (!b) return;
  if (b.customerId) {
    emailService.registeredBookingLookup(b);
    return;
  }
  const token = randomToken();
  await prisma.booking.update({ where: { id: b.id }, data: { guestAccessTokenHash: sha256(token) } });
  emailService.guestTrackingLink(b, token);
}

module.exports = {
  createBooking,
  transition,
  changeStatusByStaff,
  assertCustomerCanCancel,
  listMine,
  getMine,
  cancelMine,
  getByGuestToken,
  cancelByGuest,
  requestGuestLink,
  afterStatusChange,
  OWNER_INCLUDE,
  ACTIVE_STATUSES,
  TRANSITIONS,
};
