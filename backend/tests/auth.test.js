const { request, app, prisma, ADMIN, CUSTOMER, unique, loginAs, newCustomer, captureEmails, flush } = require('./helpers');

afterAll(() => prisma.$disconnect());

describe('Auth', () => {
  test('register creates a CUSTOMER, sets an httpOnly cookie and never returns the password hash', async () => {
    const email = `${unique('reg')}@example.com`;
    const res = await request(app).post('/api/auth/register').send({ firstName: 'Ana', lastName: 'Santos', email, password: 'Secret123' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ email, role: 'CUSTOMER', firstName: 'Ana' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password_hash|\$2b\$/);
    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/tt_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  test('register rejects duplicate email, weak password and missing names', async () => {
    const dup = await request(app).post('/api/auth/register').send({ firstName: 'A', lastName: 'B', email: CUSTOMER.email, password: 'Secret123' });
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/api/auth/register').send({ firstName: 'A', lastName: 'B', email: `${unique()}@example.com`, password: 'short' });
    expect(weak.status).toBe(422);
    expect(weak.body.errors[0].field).toBe('password');
    const noName = await request(app).post('/api/auth/register').send({ email: `${unique()}@example.com`, password: 'Secret123' });
    expect(noName.status).toBe(422);
  });

  test('register ignores a role sent by the client (no privilege escalation)', async () => {
    const email = `${unique('esc')}@example.com`;
    const res = await request(app).post('/api/auth/register').send({ firstName: 'Evil', lastName: 'User', email, password: 'Secret123', role: 'ADMIN', roleId: 1 });
    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe('CUSTOMER');
  });

  test('login works with the right password, fails with a generic message otherwise', async () => {
    const agent = await loginAs(CUSTOMER);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(CUSTOMER.email);

    const wrong = await request(app).post('/api/auth/login').send({ email: CUSTOMER.email, password: 'nope-nope1' });
    const missing = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'nope-nope1' });
    expect(wrong.status).toBe(401);
    expect(missing.status).toBe(401);
    expect(wrong.body.message).toBe(missing.body.message); // no user enumeration
  });

  test('email is case-insensitive', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: CUSTOMER.email.toUpperCase(), password: CUSTOMER.password });
    expect(res.status).toBe(200);
  });

  test('"remember me" issues a 30-day cookie; normal login a 1-day cookie', async () => {
    const short = await request(app).post('/api/auth/login').send(CUSTOMER);
    const long = await request(app).post('/api/auth/login').send({ ...CUSTOMER, rememberMe: true });
    const maxAge = (r) => Number(/Max-Age=(\d+)/.exec(r.headers['set-cookie'][0])[1]);
    expect(maxAge(short)).toBe(86400);
    expect(maxAge(long)).toBe(30 * 86400);
  });

  test('/me requires login; a forged or tampered token is rejected', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const forged = await request(app).get('/api/auth/me').set('Cookie', 'tt_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIiwidHYiOjB9.bad');
    expect(forged.status).toBe(401);
  });

  test('logout revokes the session server-side (stolen cookie stops working)', async () => {
    const { agent } = await newCustomer();
    const login = await agent.get('/api/auth/me');
    expect(login.status).toBe(200);
    // Simulate an attacker who copied the cookie before logout.
    const stolen = agent.jar.getCookie('tt_session', { domain: '127.0.0.1', path: '/', secure: false, script: false });
    await agent.post('/api/auth/logout');
    const replay = await request(app).get('/api/auth/me').set('Cookie', `tt_session=${stolen?.value}`);
    expect(replay.status).toBe(401);
  });

  test('suspended users cannot log in, and existing sessions stop working', async () => {
    const { agent, user, password } = await newCustomer();
    await prisma.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: user.email, password })).status).toBe(403);
  });

  test('profile update changes only allowed fields', async () => {
    const { agent, user } = await newCustomer();
    const res = await agent.patch('/api/auth/me').send({ firstName: 'Maria', phone: '0917 123 4567', email: 'hijack@example.com', status: 'ACTIVE' });
    expect(res.status).toBe(200);
    expect(res.body.data.firstName).toBe('Maria');
    expect(res.body.data.email).toBe(user.email);
  });

  test('change password: needs the current password, keeps this session, logs out other sessions', async () => {
    const { agent, user, password } = await newCustomer();
    const other = await loginAs({ email: user.email, password });
    const bad = await agent.patch('/api/auth/me/password').send({ currentPassword: 'wrong-pass1', newPassword: 'NewPass123' });
    expect(bad.status).toBe(400);
    const good = await agent.patch('/api/auth/me/password').send({ currentPassword: password, newPassword: 'NewPass123' });
    expect(good.status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await other.get('/api/auth/me')).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: user.email, password: 'NewPass123' })).status).toBe(200);
  });

  test('forgot/reset password: generic response, emailed one-time link, token works once', async () => {
    const { user } = await newCustomer();
    const mail = captureEmails();
    try {
      const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
      const known = await request(app).post('/api/auth/forgot-password').send({ email: user.email });
      expect(unknown.status).toBe(200);
      expect(known.body.message).toBe(unknown.body.message);
      await flush();
      const msg = mail.sent.find((m) => m.to === user.email && /Reset/.test(m.subject));
      expect(msg).toBeTruthy();
      const token = decodeURIComponent(/token=([^"&]+)/.exec(msg.html)[1]);

      const stored = await prisma.user.findUnique({ where: { id: user.id } });
      expect(stored.resetTokenHash).not.toBe(token); // only the hash is stored

      const reset = await request(app).post('/api/auth/reset-password').send({ token, password: 'Reset1234' });
      expect(reset.status).toBe(200);
      const again = await request(app).post('/api/auth/reset-password').send({ token, password: 'Reset5678' });
      expect(again.status).toBe(400);
      expect((await request(app).post('/api/auth/login').send({ email: user.email, password: 'Reset1234' })).status).toBe(200);
    } finally {
      mail.restore();
    }
  });

  test('expired reset token is rejected', async () => {
    const { user } = await newCustomer();
    const { sha256 } = require('../src/utils/tokens');
    await prisma.user.update({ where: { id: user.id }, data: { resetTokenHash: sha256('expired-token-value-123456'), resetTokenExpiresAt: new Date(Date.now() - 1000) } });
    const res = await request(app).post('/api/auth/reset-password').send({ token: 'expired-token-value-123456', password: 'Reset1234' });
    expect(res.status).toBe(400);
  });

  test('seeded admin can log in and has the ADMIN role', async () => {
    const agent = await loginAs(ADMIN);
    const me = await agent.get('/api/auth/me');
    expect(me.body.data.role).toBe('ADMIN');
  });
});
