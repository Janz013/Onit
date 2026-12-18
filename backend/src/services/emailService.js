/**
 * Transactional emails. Every public function is fire-and-forget: it never throws and never
 * blocks the request, so a mail outage can't break a reservation.
 */
const mailer = require('../config/mailer');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { ymdOf } = require('../utils/dates');
const { wiseOption, wisePayUrl } = require('../utils/wiseLink');

const BRAND = { navy: '#0e3d5c', coral: '#e5533a', sea: '#0acabd' };
const FALLBACK_COMPANY = { name: 'On-It Palawan Travel and Tours Services', email: null, phone: null };

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const peso = (v) => `₱${Number(v ?? 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDate = (d) => {
  const ymd = typeof d === 'string' ? d : ymdOf(d);
  if (!ymd) return '';
  return new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-PH', { timeZone: 'UTC', weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' });
};

const STATUS_LABEL = {
  PENDING: 'Pending review',
  CONFIRMED: 'Confirmed',
  REJECTED: 'Not accepted',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

async function getCompany() {
  try {
    const row = await prisma.websiteSetting.findUnique({ where: { key: 'company' } });
    return { ...FALLBACK_COMPANY, ...(row?.value ?? {}) };
  } catch {
    return FALLBACK_COMPANY;
  }
}

function layout(company, title, bodyHtml) {
  const contact = [company.email, company.phone].filter(Boolean).map(esc).join(' · ');
  return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#334155">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden">
    <tr><td style="background:${BRAND.navy};padding:20px 28px;color:#ffffff;font-size:18px;font-weight:bold">${esc(company.name)}</td></tr>
    <tr><td style="height:4px;background:${BRAND.sea}"></td></tr>
    <tr><td style="padding:28px">
      <h1 style="margin:0 0 16px;font-size:20px;color:${BRAND.navy}">${esc(title)}</h1>
      ${bodyHtml}
    </td></tr>
    <tr><td style="padding:16px 28px;background:#f8fafc;font-size:12px;color:#64748b">${contact || esc(company.name)}<br>This is an automated message. Please do not reply directly to this email.</td></tr>
  </table></td></tr></table></body></html>`;
}

const button = (url, label) =>
  `<p style="margin:24px 0"><a href="${esc(url)}" style="background:${BRAND.navy};color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;display:inline-block">${esc(label)}</a></p>`;

function bookingSummary(b) {
  const rows = [
    ['Reference no.', `<strong>${esc(b.referenceNo)}</strong>`],
    ['Tour', esc(b.tourPackage?.title)],
    ['Travel date', `${esc(formatDate(b.travelDate))}${b.schedule?.departureTime ? ` · ${esc(b.schedule.departureTime)}` : ''}`],
    ['Travelers', esc(b.numTravelers)],
    ...(b.meetingPlace ? [['Meeting place', esc(b.meetingPlace)]] : []),
    ['Total amount', esc(peso(b.totalAmount))],
    ['Status', esc(STATUS_LABEL[b.status] ?? b.status)],
  ];
  return `<table role="presentation" cellpadding="6" cellspacing="0" style="width:100%;border:1px solid #e2e8f0;border-radius:8px;font-size:14px">
    ${rows.map(([k, v]) => `<tr><td style="color:#64748b;width:40%">${k}</td><td>${v}</td></tr>`).join('')}
  </table>`;
}

function dispatch(promise, label) {
  return promise.catch((err) => console.error(`[email] ${label} failed:`, err.message));
}

async function send(to, subject, title, bodyHtml) {
  const company = await getCompany();
  const recipients = Array.isArray(to) ? to.filter(Boolean) : [to].filter(Boolean);
  if (!recipients.length) return null;
  return mailer.sendMail({ to: recipients.join(', '), subject: `${subject} | ${company.name}`, html: layout(company, title, bodyHtml) });
}

// ─────────────────────────────── Links ───────────────────────────────

const trackingUrl = (ref, token) => `${env.CLIENT_URL}/bookings/track/${encodeURIComponent(ref)}?t=${encodeURIComponent(token)}`;

// ─────────────────────────────── Emails ───────────────────────────────

/** To the customer right after a reservation is submitted. */
function bookingReceived(b, { guestToken } = {}) {
  const link = trackingUrl(b.referenceNo, guestToken);
  const body = `
    <p>Hi ${esc(b.contactName)},</p>
    <p>Thank you! We received your reservation. Our team will review it and email you once it is confirmed.</p>
    ${bookingSummary(b)}
    <p style="margin-top:16px"><strong>No payment is taken online.</strong> Once your reservation is confirmed, you can pay us directly (cash, GCash, Maya or bank transfer). Payment details are on your reservation page.</p>
    ${button(link, 'Track your reservation')}
    <p style="font-size:12px;color:#64748b">Keep this email: the link above is your private access to this reservation.</p>`;
  return dispatch(send(b.contactEmail, `Reservation received (${b.referenceNo})`, 'Reservation received', body), 'bookingReceived');
}

/** A "Pay with Wise" button for a confirmed booking with a balance, when the agency set up a Wise link. */
async function wisePayBlock(b) {
  const balance = Number(b.totalAmount) - Number(b.amountPaid ?? 0);
  if (b.status !== 'CONFIRMED' || !(balance > 0)) return '';
  const row = await prisma.websiteSetting.findUnique({ where: { key: 'payment_instructions' } });
  const wise = wiseOption(row?.value);
  if (!wise) return '';
  const url = wisePayUrl(wise.paymentLink, { amount: balance, reference: b.referenceNo, prefillAmount: wise.prefillAmount !== false });
  return `
    <p style="margin-top:16px">You can pay the balance of <strong>${esc(peso(balance))}</strong> securely online through Wise, from any country. Your reference <strong>${esc(b.referenceNo)}</strong> is filled in for you. Other ways to pay are on your reservation page.</p>
    ${button(url, 'Pay with Wise')}`;
}

/** To the customer whenever the booking status changes. */
function bookingStatusChanged(b, { remarks } = {}) {
  const intro = {
    CONFIRMED: 'Good news! Your reservation is <strong>confirmed</strong>. Please settle your payment directly with us before the tour.',
    REJECTED: 'We are sorry, but we are unable to accept your reservation.',
    CANCELLED: 'Your reservation has been <strong>cancelled</strong>.',
    COMPLETED: 'Thank you for travelling with us! We hope you enjoyed the tour. We would love to hear your feedback.',
  }[b.status] ?? `Your reservation status is now ${esc(b.status)}.`;
  const link = `${env.CLIENT_URL}/bookings/track`;
  const compose = async () => `
    <p>Hi ${esc(b.contactName)},</p>
    <p>${intro}</p>
    ${remarks ? `<p><strong>Note from our team:</strong> ${esc(remarks)}</p>` : ''}
    ${bookingSummary(b)}
    ${await wisePayBlock(b)}
    ${button(link, 'Check your reservation')}
    <p style="font-size:12px;color:#64748b">Use the tracking link from your first email, or enter your reference number and email on the page above to receive a new link.</p>`;
  return dispatch(
    compose().then((body) => send(b.contactEmail, `Reservation ${STATUS_LABEL[b.status]?.toLowerCase() ?? 'updated'} (${b.referenceNo})`, `Reservation ${STATUS_LABEL[b.status] ?? 'update'}`, body)),
    'bookingStatusChanged'
  );
}

/** Acknowledges a payment (or refund) recorded by staff. */
function paymentRecorded(b, p) {
  const isRefund = p.type === 'REFUND';
  const body = `
    <p>Hi ${esc(b.contactName)},</p>
    <p>We recorded a ${isRefund ? 'refund' : 'payment'} of <strong>${esc(peso(p.amount))}</strong> (${esc(p.method.replace('_', ' ').toLowerCase())}) for your reservation <strong>${esc(b.referenceNo)}</strong>.</p>
    <p>Total paid: ${esc(peso(b.amountPaid))} of ${esc(peso(b.totalAmount))}.</p>`;
  return dispatch(send(b.contactEmail, `${isRefund ? 'Refund' : 'Payment'} recorded (${b.referenceNo})`, isRefund ? 'Refund recorded' : 'Payment received', body), 'paymentRecorded');
}

/** "Find my reservation": new private link for a guest booking. */
function guestTrackingLink(b, token) {
  const body = `
    <p>Hi ${esc(b.contactName)},</p>
    <p>Here is your new private link to view reservation <strong>${esc(b.referenceNo)}</strong>. Earlier links no longer work.</p>
    ${button(trackingUrl(b.referenceNo, token), 'View your reservation')}
    <p style="font-size:12px;color:#64748b">If you did not request this, you can ignore this email.</p>`;
  return dispatch(send(b.contactEmail, `Your reservation link (${b.referenceNo})`, 'Your reservation link', body), 'guestTrackingLink');
}

const tripUrl = (ref, token) => `${env.CLIENT_URL}/trips/${encodeURIComponent(ref)}?t=${encodeURIComponent(token)}`;
const tripTotal = (t) => t.bookings.reduce((sum, b) => sum + Number(b.totalAmount), 0);

/** To the customer after several tours were reserved together: one email for the whole trip. */
function tripReceived(t, { guestToken } = {}) {
  const body = `
    <p>Hi ${esc(t.contactName)},</p>
    <p>Thank you! We received your trip <strong>${esc(t.referenceNo)}</strong> with ${t.bookings.length} tour reservation(s). Our team reviews each one and emails you once it is confirmed.</p>
    ${t.bookings.map((b) => `<div style="margin-top:12px">${bookingSummary(b)}</div>`).join('')}
    <p style="margin-top:16px"><strong>Estimated total: ${esc(peso(tripTotal(t)))}</strong></p>
    <p><strong>No payment is taken online.</strong> Once a reservation is confirmed, you can pay us directly (cash, GCash, Maya or bank transfer).</p>
    ${button(tripUrl(t.referenceNo, guestToken), 'View your trip')}
    <p style="font-size:12px;color:#64748b">Keep this email: the link above is your private access to all the reservations in this trip.</p>`;
  return dispatch(send(t.contactEmail, `Trip received (${t.referenceNo})`, 'Trip received', body), 'tripReceived');
}

/** New private link for a whole trip ("Find my reservation" with a trip reference). */
function tripLink(t, token) {
  const body = `
    <p>Hi ${esc(t.contactName)},</p>
    <p>Here is your new private link to view trip <strong>${esc(t.referenceNo)}</strong>. Earlier links no longer work.</p>
    ${button(tripUrl(t.referenceNo, token), 'View your trip')}
    <p style="font-size:12px;color:#64748b">If you did not request this, you can ignore this email.</p>`;
  return dispatch(send(t.contactEmail, `Your trip link (${t.referenceNo})`, 'Your trip link', body), 'tripLink');
}

/** To the agency: a new reservation needs review. */
function adminNewBooking(b) {
  if (!env.ADMIN_NOTIFY_EMAILS.length) return Promise.resolve();
  const body = `
    <p>A new reservation was submitted and is waiting for review.</p>
    ${bookingSummary(b)}
    <p>Contact: ${esc(b.contactName)} · ${esc(b.contactEmail)} · ${esc(b.contactPhone)}</p>
    ${b.specialRequests ? `<p>Special requests: ${esc(b.specialRequests)}</p>` : ''}
    ${button(`${env.CLIENT_URL}/admin/reservations/${b.id}`, 'Review reservation')}`;
  return dispatch(send(env.ADMIN_NOTIFY_EMAILS, `New reservation ${b.referenceNo}`, 'New reservation', body), 'adminNewBooking');
}

/** To the agency: a new contact-form inquiry. */
function adminNewInquiry(i) {
  if (!env.ADMIN_NOTIFY_EMAILS.length) return Promise.resolve();
  const body = `
    <p><strong>${esc(i.name)}</strong> (${esc(i.email)}${i.phone ? `, ${esc(i.phone)}` : ''}) sent a message:</p>
    <p><strong>${esc(i.subject)}</strong></p>
    <p style="white-space:pre-line">${esc(i.message)}</p>
    ${button(`${env.CLIENT_URL}/admin/inquiries/${i.id}`, 'Open inquiry')}`;
  return dispatch(send(env.ADMIN_NOTIFY_EMAILS, `New inquiry: ${i.subject}`, 'New inquiry', body), 'adminNewInquiry');
}

/** Staff reply to an inquiry. */
function inquiryResponse(i) {
  const body = `
    <p>Hi ${esc(i.name)},</p>
    <p style="white-space:pre-line">${esc(i.response)}</p>
    <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0">
    <p style="font-size:12px;color:#64748b">Your message: <strong>${esc(i.subject)}</strong><br><span style="white-space:pre-line">${esc(i.message)}</span></p>`;
  return dispatch(send(i.email, `Re: ${i.subject}`, 'Reply to your inquiry', body), 'inquiryResponse');
}

function passwordReset(u, token) {
  const url = `${env.CLIENT_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const body = `
    <p>Hi ${esc(u.firstName)},</p>
    <p>We received a request to reset your password. This link expires in ${env.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes.</p>
    ${button(url, 'Reset password')}
    <p style="font-size:12px;color:#64748b">If you did not request this, you can ignore this email. Your password stays the same.</p>`;
  return dispatch(send(u.email, 'Reset your password', 'Reset your password', body), 'passwordReset');
}

module.exports = {
  bookingReceived,
  bookingStatusChanged,
  paymentRecorded,
  guestTrackingLink,
  tripReceived,
  tripLink,
  adminNewBooking,
  adminNewInquiry,
  inquiryResponse,
  passwordReset,
  // exported for tests
  _internals: { esc, trackingUrl },
};
