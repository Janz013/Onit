const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const mailer = require('../src/config/mailer');
const { dateOnly, today, addDays, ymdOf } = require('../src/utils/dates');

const ADMIN = { email: 'admin@test.local', password: 'Admin12345' };
const CUSTOMER = { email: 'customer@example.com', password: 'Customer123!' };

let seq = 0;
const unique = (prefix = 'x') => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

/** A supertest agent that keeps cookies (a logged-in browser). */
async function loginAs({ email, password }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

async function newCustomer(overrides = {}) {
  const data = { firstName: 'Test', lastName: 'Customer', email: `${unique('cust')}@example.com`, password: 'Passw0rd!', ...overrides };
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(data);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.data, password: data.password };
}

async function newStaff() {
  const role = await prisma.role.findUniqueOrThrow({ where: { name: 'STAFF' } });
  const bcrypt = require('bcrypt');
  const email = `${unique('staff')}@test.local`;
  await prisma.user.create({ data: { roleId: role.id, email, firstName: 'Staff', lastName: 'Member', passwordHash: await bcrypt.hash('Staff12345', 4) } });
  return loginAs({ email, password: 'Staff12345' });
}

/** Seeded Underground River package. */
const seededPackage = () => prisma.tourPackage.findUniqueOrThrow({ where: { slug: 'underground-river-tour' } });

/** A fresh OPEN schedule (own capacity) so tests don't interfere with each other. */
async function newSchedule({ capacity = 10, daysAhead = 10, price = null, packageId } = {}) {
  const pkg = packageId ? { id: packageId } : await seededPackage();
  return prisma.tourSchedule.create({
    data: { tourPackageId: pkg.id, departureDate: addDays(today(), daysAhead), departureTime: '07:00', maxCapacity: capacity, priceOverride: price },
  });
}

const travelers = (n) => Array.from({ length: n }, (_, i) => ({ fullName: `Traveler ${i + 1}`, nationality: 'Filipino' }));

function bookingBody(schedule, n = 2, extra = {}) {
  return {
    scheduleId: schedule.id,
    numTravelers: n,
    travelers: travelers(n),
    contact: { name: 'Juan Dela Cruz', email: 'juan@example.com', phone: '09171234567' },
    ...extra,
  };
}

/** Captures emails sent during a test. */
function captureEmails() {
  const sent = [];
  const spy = jest.spyOn(mailer, 'sendMail').mockImplementation(async (msg) => {
    sent.push(msg);
    return { messageId: 'test' };
  });
  return { sent, restore: () => spy.mockRestore() };
}

/** Wait for fire-and-forget work (emails/notifications) to finish. */
const flush = () => new Promise((r) => setTimeout(r, 150));

module.exports = { request, app, prisma, ADMIN, CUSTOMER, unique, loginAs, newCustomer, newStaff, seededPackage, newSchedule, travelers, bookingBody, captureEmails, flush, dateOnly, today, addDays, ymdOf };
