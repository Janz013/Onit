const nodemailer = require('nodemailer');
const env = require('./env');

// When SMTP isn't configured (local dev), log emails to the console instead of sending.
const transporter = env.smtpConfigured
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : nodemailer.createTransport({ jsonTransport: true });

if (!env.smtpConfigured && !env.isProduction) {
  console.warn('[mailer] SMTP not configured: emails will be logged, not sent.');
}

async function sendMail({ to, subject, html, text }) {
  const info = await transporter.sendMail({ from: env.MAIL_FROM, to, subject, html, text });
  if (!env.smtpConfigured) console.log('[mailer] (not sent)', { to, subject });
  return info;
}

module.exports = { transporter, sendMail };
