const nodemailer = require('nodemailer');
const env = require('./env');

// When SMTP isn't configured (local dev, tests), emails are captured as JSON instead of sent.
const transporter = env.smtpConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : nodemailer.createTransport({ jsonTransport: true });

const quiet = env.NODE_ENV === 'test';

if (!env.smtpConfigured && !env.isProduction && !quiet) {
  console.warn('[mailer] SMTP not configured: emails will be logged, not sent.');
}

async function sendMail({ to, subject, html, text }) {
  const info = await transporter.sendMail({ from: env.MAIL_FROM, to, subject, html, text });
  if (!env.smtpConfigured && !quiet) console.log('[mailer] (not sent)', { to, subject });
  return info;
}

// Exported as an object (not destructured by callers) so tests can spy on sendMail.
module.exports = { transporter, sendMail };
