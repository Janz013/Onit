/**
 * Sends one test email with the SMTP settings in backend/.env, and explains what went wrong if it fails.
 *   node scripts/test-email.js you@example.com
 * Never prints the password.
 */
const env = require('../src/config/env');
const { transporter } = require('../src/config/mailer');

const to = process.argv[2];
if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
  console.error('Usage: node scripts/test-email.js you@example.com');
  process.exit(1);
}
if (!env.smtpConfigured) {
  console.error('SMTP is not set up: fill in SMTP_HOST, SMTP_USER and SMTP_PASS in backend/.env (see docs/EMAIL_SETUP.md).');
  process.exit(1);
}

const HINTS = {
  EAUTH: 'The server refused the username or password. For Gmail, SMTP_PASS must be a 16-letter App Password (not your normal password), and SMTP_USER the full Gmail address.',
  ECONNECTION: 'Could not connect. Check SMTP_HOST and SMTP_PORT (Gmail: smtp.gmail.com, 465 with SMTP_SECURE=true).',
  ETIMEDOUT: 'The connection timed out. Your network or antivirus may block the port; try 587 with SMTP_SECURE=false.',
  ESOCKET: 'TLS problem: use port 465 with SMTP_SECURE=true, or port 587 with SMTP_SECURE=false.',
};

(async () => {
  console.log(`Using ${env.SMTP_HOST}:${env.SMTP_PORT} (secure=${env.SMTP_SECURE}) as ${env.SMTP_USER}`);
  try {
    await transporter.verify();
    const info = await transporter.sendMail({
      from: env.MAIL_FROM,
      to,
      subject: 'Test email from your booking website',
      text: 'If you can read this, the website can send booking emails.',
    });
    console.log(`Sent to ${to} (message id ${info.messageId}). Check the inbox, and the spam folder the first time.`);
  } catch (err) {
    console.error(`Failed: ${err.code ?? ''} ${err.message}`);
    if (HINTS[err.code]) console.error(`Hint: ${HINTS[err.code]}`);
    process.exit(1);
  }
})();
