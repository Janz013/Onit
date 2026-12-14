const { Router } = require('express');
const prisma = require('../config/prisma');

const router = Router();

router.get('/health', async (_req, res) => {
  let database = 'connected';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = 'unreachable';
  }
  const ok = database === 'connected';
  res.status(ok ? 200 : 503).json({
    success: ok,
    data: { status: ok ? 'ok' : 'degraded', database, time: new Date().toISOString() },
  });
});

// Phase 3 resource routers mount here, e.g.:
// router.use('/auth', require('./authRoutes'));
// router.use('/destinations', require('./destinationRoutes'));

module.exports = router;
