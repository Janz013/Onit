const { Router } = require('express');
const ctrl = require('../controllers/authController');
const v = require('../validators/auth');
const validate = require('../middleware/validate');
const { authenticate, optionalAuth } = require('../middleware/authenticate');
const { authLimiter, lookupLimiter } = require('../middleware/rateLimiters');

const r = Router();

r.post('/register', authLimiter, validate(v.register), ctrl.register);
r.post('/login', authLimiter, validate(v.login), ctrl.login);
r.post('/logout', optionalAuth, ctrl.logout);
r.post('/forgot-password', lookupLimiter, validate(v.forgot), ctrl.forgotPassword);
r.post('/reset-password', authLimiter, validate(v.reset), ctrl.resetPassword);

r.get('/me', authenticate, ctrl.me);
r.patch('/me', authenticate, validate(v.updateProfile), ctrl.updateMe);
r.patch('/me/password', authenticate, authLimiter, validate(v.changePassword), ctrl.changePassword);

module.exports = r;
