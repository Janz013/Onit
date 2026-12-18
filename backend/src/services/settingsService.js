const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const activity = require('./activityLogService');
const upload = require('./uploadService');
const { isWiseLink } = require('../utils/wiseLink');

/** Keys the admin can edit. Each value is a JSON object (structure validated loosely per key). */
const EDITABLE = {
  company: ['name', 'shortName', 'tagline', 'email', 'phone', 'businessHours', 'address', 'city', 'country', 'currency', 'currencySymbol', 'mapEmbedUrl', 'mapUrl', 'exchangeRates'],
  social: ['facebook', 'instagram', 'tiktok', 'youtube', 'messenger', 'whatsapp', 'viber'],
  branding: ['logoUrl', 'logoSquareUrl', 'colors'],
  about: ['background', 'history', 'mission', 'vision', 'services', 'whyChooseUs', 'imageUrl'],
  homepage: ['heroTitle', 'heroSubtitle', 'heroImages', 'aboutTeaser'],
  cancellation_policy: ['refundable', 'summary', 'refundableCases', 'notes'],
  payment_instructions: ['intro', 'options'],
  booking: ['allowPartialPayments', 'refundsHandledBy', 'pendingHoldsSeats', 'onlinePayments'],
};

async function getAll() {
  const rows = await prisma.websiteSetting.findMany({ where: { key: { in: Object.keys(EDITABLE) } }, include: { updatedBy: { select: { id: true, firstName: true, lastName: true } } } });
  return Object.fromEntries(
    Object.keys(EDITABLE).map((k) => {
      const row = rows.find((r) => r.key === k);
      return [k, { value: row?.value ?? {}, updatedAt: row?.updatedAt ?? null, updatedBy: row?.updatedBy ? `${row.updatedBy.firstName} ${row.updatedBy.lastName}` : null }];
    })
  );
}

/** A payment link is shown as a button to customers, so only a real Wise link is accepted. */
function checkPaymentOptions(options) {
  if (!Array.isArray(options)) throw ApiError.unprocessable('Payment options must be a list');
  options.forEach((o, i) => {
    if (o?.paymentLink == null || o.paymentLink === '') return;
    if (o.method !== 'WISE') throw ApiError.unprocessable('Only the Wise option can have a payment link', [{ field: `options[${i}].paymentLink`, message: 'Only the Wise option can have a payment link' }]);
    if (!isWiseLink(o.paymentLink)) throw ApiError.unprocessable('Enter your Wise payment link', [{ field: `options[${i}].paymentLink`, message: 'Use the link Wise gives you, starting with https://wise.com/pay/' }]);
  });
}

const CURRENCY_CODES = ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'SGD', 'JPY', 'KRW', 'CNY', 'HKD', 'AED', 'CHF', 'NZD'];

/** Display-only prices in other currencies: [{ code: 'USD', rate: 58.5 }] means 1 USD = ₱58.50. */
function checkExchangeRates(rates) {
  if (!Array.isArray(rates) || rates.length > 5) throw ApiError.unprocessable('Add up to 5 currencies', [{ field: 'exchangeRates', message: 'Up to 5 currencies' }]);
  const seen = new Set();
  rates.forEach((r, i) => {
    if (!CURRENCY_CODES.includes(r?.code) || seen.has(r.code)) throw ApiError.unprocessable('Choose a currency', [{ field: `exchangeRates[${i}].code`, message: 'Choose a different currency' }]);
    seen.add(r.code);
    if (!(Number(r.rate) > 0 && Number(r.rate) < 100000)) throw ApiError.unprocessable('Enter how many pesos one unit is worth', [{ field: `exchangeRates[${i}].rate`, message: 'Enter a rate above 0' }]);
  });
}

/** Merge-update one key. Unknown fields are rejected so typos don't silently vanish. */
async function update(key, value, req) {
  const allowed = EDITABLE[key];
  if (!allowed) throw ApiError.notFound('Unknown setting');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw ApiError.unprocessable('Setting value must be an object');
  const unknown = Object.keys(value).filter((k) => !allowed.includes(k));
  if (unknown.length) throw ApiError.unprocessable(`Unknown field(s): ${unknown.join(', ')}`);
  if (key === 'booking' && value.onlinePayments === true) throw ApiError.unprocessable('Online payments are not supported on this website');
  if (key === 'payment_instructions' && value.options !== undefined) checkPaymentOptions(value.options);
  if (key === 'company' && value.exchangeRates !== undefined) {
    checkExchangeRates(value.exchangeRates);
    value = { ...value, exchangeRates: value.exchangeRates.map((r) => ({ code: r.code, rate: Number(r.rate) })) };
  }
  if (JSON.stringify(value).length > 50_000) throw ApiError.unprocessable('Setting is too large');

  const current = await prisma.websiteSetting.findUnique({ where: { key } });
  const merged = { ...(current?.value ?? {}), ...value };
  await prisma.websiteSetting.upsert({ where: { key }, update: { value: merged, updatedById: req.user.id }, create: { key, value: merged, updatedById: req.user.id } });
  await activity.log(req, 'SETTINGS_UPDATED', 'WebsiteSetting', null, { key, fields: Object.keys(value) });
  return merged;
}

/** Generic admin image upload (logo, hero banners, About photo). Returns { url, publicId }. */
async function uploadAsset(file, req) {
  const img = await upload.uploadImage(file, 'site');
  await activity.log(req, 'SITE_IMAGE_UPLOADED', 'WebsiteSetting', null, { publicId: img.publicId });
  return img;
}

module.exports = { getAll, update, uploadAsset, EDITABLE, CURRENCY_CODES };
