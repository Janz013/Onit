const crypto = require('crypto');
const { request, app, prisma, CUSTOMER, loginAs, newCustomer, seededPackage, newSchedule, bookingBody, travelers, captureEmails, flush, today, addDays } = require('./helpers');

const key = () => crypto.randomUUID();
const post = (agentOrApp, body, k = key()) => agentOrApp.post('/api/bookings').set('Idempotency-Key', k).send(body);

afterAll(() => prisma.$disconnect());

describe('Reservations: registered customers', () => {
  test('creates a PENDING/UNPAID booking; total is computed on the server; seats are reserved', async () => {
    const sch = await newSchedule({ capacity: 10 });
    const agent = await loginAs(CUSTOMER);
    const res = await post(agent, bookingBody(sch, 3, { totalAmount: '1.00', unitPrice: '0.01', contact: {} }));
    expect(res.status).toBe(201);
    const b = res.body.data.booking;
    expect(b.referenceNo).toMatch(/^OIP-\d{6}-[A-Z2-9]{6}$/);
    expect(b).toMatchObject({ status: 'PENDING', paymentStatus: 'UNPAID', numTravelers: 3, unitPrice: '2500.00', totalAmount: '7500.00', amountPaid: '0.00', balance: '7500.00', isGuestBooking: false });
    expect(b.contactEmail).toBe(CUSTOMER.email); // defaults to the profile
    expect(b.travelers).toHaveLength(3);
    expect(b.travelers[0].isLead).toBe(true);
    expect(res.body.data.guestAccessToken).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toMatch(/adminNotes|guestAccessTokenHash|idempotency/i);
    expect((await prisma.tourSchedule.findUnique({ where: { id: sch.id } })).reservedSlots).toBe(3);

    const mine = await agent.get('/api/bookings/mine');
    expect(mine.body.data.map((x) => x.referenceNo)).toContain(b.referenceNo);
    const detail = await agent.get(`/api/bookings/mine/${b.referenceNo}`);
    expect(detail.body.data.statusHistory[0]).toMatchObject({ toStatus: 'PENDING' });
  });

  test('schedule price override is used for the total', async () => {
    const sch = await newSchedule({ price: '3000.00' });
    const agent = await loginAs(CUSTOMER);
    const res = await post(agent, bookingBody(sch, 2));
    expect(res.body.data.booking.totalAmount).toBe('6000.00');
  });

  test('a customer cannot see or cancel another customer\'s booking', async () => {
    const sch = await newSchedule();
    const a = await newCustomer();
    const b = await newCustomer();
    const created = await post(a.agent, bookingBody(sch, 1, { contact: { phone: '09170000001' } }));
    const ref = created.body.data.booking.referenceNo;
    expect((await b.agent.get(`/api/bookings/mine/${ref}`)).status).toBe(404);
    expect((await b.agent.post(`/api/bookings/mine/${ref}/cancel`).send({})).status).toBe(404);
    expect((await request(app).get('/api/bookings/mine')).status).toBe(401);
  });

  test('customer without a phone on file must give one', async () => {
    const sch = await newSchedule();
    const { agent } = await newCustomer();
    const res = await post(agent, bookingBody(sch, 1, { contact: {} }));
    expect(res.status).toBe(422);
    expect(res.body.errors[0].field).toBe('contact.phone');
  });

  test('customer cancels a PENDING booking: seats are released, history recorded, cannot cancel twice', async () => {
    const sch = await newSchedule({ capacity: 5 });
    const agent = await loginAs(CUSTOMER);
    const ref = (await post(agent, bookingBody(sch, 4))).body.data.booking.referenceNo;
    const res = await agent.post(`/api/bookings/mine/${ref}/cancel`).send({ reason: 'Change of plans' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect(res.body.data.statusHistory.map((h) => h.toStatus)).toEqual(['PENDING', 'CANCELLED']);
    expect((await prisma.tourSchedule.findUnique({ where: { id: sch.id } })).reservedSlots).toBe(0);
    expect((await agent.post(`/api/bookings/mine/${ref}/cancel`).send({})).status).toBe(409);
  });

  test('cancellation policy: a CONFIRMED booking inside the cutoff cannot be cancelled online', async () => {
    const pkg = await seededPackage();
    await prisma.tourPackage.update({ where: { id: pkg.id }, data: { cancellationCutoffDays: 3 } });
    try {
      const near = await newSchedule({ daysAhead: 2 });
      const far = await newSchedule({ daysAhead: 10 });
      const agent = await loginAs(CUSTOMER);
      const refNear = (await post(agent, bookingBody(near, 1))).body.data.booking.referenceNo;
      const refFar = (await post(agent, bookingBody(far, 1))).body.data.booking.referenceNo;
      await prisma.booking.updateMany({ where: { referenceNo: { in: [refNear, refFar] } }, data: { status: 'CONFIRMED' } });

      const blocked = await agent.post(`/api/bookings/mine/${refNear}/cancel`).send({});
      expect(blocked.status).toBe(409);
      expect(blocked.body.message).toMatch(/3 day/);
      expect((await agent.post(`/api/bookings/mine/${refFar}/cancel`).send({})).status).toBe(200);
    } finally {
      await prisma.tourPackage.update({ where: { id: pkg.id }, data: { cancellationCutoffDays: 1 } });
    }
  });
});

describe('Reservations: guests', () => {
  test('guest booking needs contact details', async () => {
    const sch = await newSchedule();
    const res = await post(request(app), bookingBody(sch, 1, { contact: { name: 'No Email' } }));
    expect(res.status).toBe(422);
  });

  test('guest gets a private token once; only its hash is stored; token is required to view', async () => {
    const sch = await newSchedule();
    const mail = captureEmails();
    try {
      const res = await post(request(app), bookingBody(sch, 2));
      expect(res.status).toBe(201);
      const { booking, guestAccessToken } = res.body.data;
      expect(booking.isGuestBooking).toBe(true);
      expect(guestAccessToken).toMatch(/^[A-Za-z0-9_-]{40,}$/);

      const row = await prisma.booking.findUnique({ where: { referenceNo: booking.referenceNo } });
      expect(row.customerId).toBeNull();
      expect(row.guestAccessTokenHash).not.toBe(guestAccessToken);
      expect(row.guestAccessTokenHash).toHaveLength(64);

      const view = await request(app).get(`/api/bookings/track/${booking.referenceNo}`).set('X-Booking-Token', guestAccessToken);
      expect(view.status).toBe(200);
      expect(view.body.data.referenceNo).toBe(booking.referenceNo);

      const wrong = await request(app).get(`/api/bookings/track/${booking.referenceNo}`).set('X-Booking-Token', 'x'.repeat(43));
      const missing = await request(app).get(`/api/bookings/track/OIP-000000-ZZZZZZ`).set('X-Booking-Token', guestAccessToken);
      expect(wrong.status).toBe(404);
      expect(missing.status).toBe(404);
      expect(wrong.body.message).toBe(missing.body.message);
      expect((await request(app).get(`/api/bookings/track/${booking.referenceNo}`)).status).toBe(422);

      await flush();
      const toGuest = mail.sent.find((m) => m.to === 'juan@example.com');
      expect(toGuest.html).toContain(`/bookings/track/${booking.referenceNo}?t=${guestAccessToken}`);
      expect(mail.sent.find((m) => m.to === 'agency@test.local')).toBeTruthy(); // admin alert
    } finally {
      mail.restore();
    }
  });

  test('"find my reservation": same answer either way; emails a new link; the old link stops working', async () => {
    const sch = await newSchedule();
    const first = await post(request(app), bookingBody(sch, 1, { contact: { name: 'Lookup Guest', email: 'lookup@example.com', phone: '09171112222' } }));
    const { booking, guestAccessToken: oldToken } = first.body.data;
    const mail = captureEmails();
    try {
      const good = await request(app).post('/api/bookings/track/lookup').send({ referenceNo: booking.referenceNo, email: 'LOOKUP@example.com' });
      const bad = await request(app).post('/api/bookings/track/lookup').send({ referenceNo: booking.referenceNo, email: 'someone-else@example.com' });
      expect(good.status).toBe(200);
      expect(good.body.message).toBe(bad.body.message);
      await flush();
      const sent = mail.sent.filter((m) => /reservation link/i.test(m.subject));
      expect(sent).toHaveLength(1);
      expect(sent[0].to).toBe('lookup@example.com');
      const newToken = decodeURIComponent(/\?t=([^"&]+)/.exec(sent[0].html)[1]);
      expect((await request(app).get(`/api/bookings/track/${booking.referenceNo}`).set('X-Booking-Token', newToken)).status).toBe(200);
      expect((await request(app).get(`/api/bookings/track/${booking.referenceNo}`).set('X-Booking-Token', oldToken)).status).toBe(404);
    } finally {
      mail.restore();
    }
  });

  test('guest can cancel with the token; seats released', async () => {
    const sch = await newSchedule({ capacity: 4 });
    const { booking, guestAccessToken } = (await post(request(app), bookingBody(sch, 2))).body.data;
    const res = await request(app).post(`/api/bookings/track/${booking.referenceNo}/cancel`).set('X-Booking-Token', guestAccessToken).send({ reason: 'Sick' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
    expect((await prisma.tourSchedule.findUnique({ where: { id: sch.id } })).reservedSlots).toBe(0);
  });

  test('a registered customer cannot open a guest booking through /mine, even with the same email', async () => {
    const sch = await newSchedule();
    const { agent, user } = await newCustomer();
    const res = await post(request(app), bookingBody(sch, 1, { contact: { name: 'Same Email', email: user.email, phone: '09170000000' } }));
    expect((await agent.get(`/api/bookings/mine/${res.body.data.booking.referenceNo}`)).status).toBe(404);
  });

  test('HTML in guest input is escaped in emails', async () => {
    const sch = await newSchedule();
    const mail = captureEmails();
    try {
      await post(request(app), bookingBody(sch, 1, { contact: { name: '<script>alert(1)</script>', email: 'xss@example.com', phone: '09170000000' }, specialRequests: '<img src=x onerror=alert(1)>' }));
      await flush();
      const html = mail.sent.map((m) => m.html).join('\n');
      expect(html).not.toContain('<script>alert(1)</script>');
      expect(html).not.toContain('<img src=x');
      expect(html).toContain('&lt;script&gt;');
    } finally {
      mail.restore();
    }
  });
});

describe('Reservations: integrity rules', () => {
  test('NO OVERBOOKING: 12 simultaneous 1-seat requests on a 5-seat schedule → exactly 5 succeed', async () => {
    const sch = await newSchedule({ capacity: 5 });
    const results = await Promise.all(Array.from({ length: 12 }, () => post(request(app), bookingBody(sch, 1))));
    const codes = results.map((r) => r.status);
    expect(codes.filter((c) => c === 201)).toHaveLength(5);
    expect(codes.filter((c) => c === 409)).toHaveLength(7);
    const fresh = await prisma.tourSchedule.findUnique({ where: { id: sch.id } });
    expect(fresh.reservedSlots).toBe(5);
    expect(await prisma.booking.count({ where: { scheduleId: sch.id } })).toBe(5);
  });

  test('asking for more seats than left → 409 with the number left', async () => {
    const sch = await newSchedule({ capacity: 3 });
    await post(request(app), bookingBody(sch, 2));
    const res = await post(request(app), bookingBody(sch, 2));
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Only 1 slot/);
  });

  test('DUPLICATE SUBMISSION: same Idempotency-Key returns the same booking, seats counted once', async () => {
    const sch = await newSchedule({ capacity: 10 });
    const agent = await loginAs(CUSTOMER);
    const k = key();
    const [a, b] = await Promise.all([post(agent, bookingBody(sch, 2), k), post(agent, bookingBody(sch, 2), k)]);
    const c = await post(agent, bookingBody(sch, 2), k);
    const refs = new Set([a, b, c].map((r) => r.body.data.booking.referenceNo));
    expect(refs.size).toBe(1);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(c.status).toBe(200);
    expect((await prisma.tourSchedule.findUnique({ where: { id: sch.id } })).reservedSlots).toBe(2);
  });

  test('an Idempotency-Key used by someone else is refused', async () => {
    const sch = await newSchedule();
    const k = key();
    await post(await loginAs(CUSTOMER), bookingBody(sch, 1), k);
    const other = await newCustomer();
    expect((await post(other.agent, bookingBody(sch, 1, { contact: { phone: '09170000000' } }), k)).status).toBe(409);
  });

  test('missing Idempotency-Key, traveler count mismatch, too many travelers → 422', async () => {
    const sch = await newSchedule();
    expect((await request(app).post('/api/bookings').send(bookingBody(sch, 1))).status).toBe(422);
    expect((await post(request(app), { ...bookingBody(sch, 3), travelers: travelers(2) })).status).toBe(422);
    expect((await post(request(app), bookingBody(sch, 25))).status).toBe(422);
  });

  test('closed, cancelled, past and unknown schedules cannot be booked', async () => {
    const closed = await newSchedule();
    await prisma.tourSchedule.update({ where: { id: closed.id }, data: { status: 'CLOSED' } });
    expect((await post(request(app), bookingBody(closed, 1))).status).toBe(409);

    const pkg = await seededPackage();
    const past = await prisma.tourSchedule.create({ data: { tourPackageId: pkg.id, departureDate: addDays(today(), -1), maxCapacity: 10 } });
    expect((await post(request(app), bookingBody(past, 1))).status).toBe(409);
    const sameDay = await prisma.tourSchedule.create({ data: { tourPackageId: pkg.id, departureDate: today(), maxCapacity: 10 } });
    expect((await post(request(app), bookingBody(sameDay, 1))).status).toBe(409);

    expect((await post(request(app), bookingBody({ id: 99999999 }, 1))).status).toBe(404);
  });

  test('archived tour cannot be booked even with a valid schedule id', async () => {
    const sch = await newSchedule();
    const pkg = await seededPackage();
    await prisma.tourPackage.update({ where: { id: pkg.id }, data: { status: 'ARCHIVED' } });
    try {
      expect((await post(request(app), bookingBody(sch, 1))).status).toBe(422);
    } finally {
      await prisma.tourPackage.update({ where: { id: pkg.id }, data: { status: 'ACTIVE' } });
    }
  });
});
