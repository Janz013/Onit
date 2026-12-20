const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const NAVY = '#0e3d5c';
const MUTED = '#64748b';
const LINE = '#e2e8f0';
const SKY = '#0ea5e9';
/** The agency's wide logo (navy lettering on a clear background), bundled with the server. */
const LOGO = path.join(__dirname, '..', '..', 'assets', 'brand', 'logo-wide.png');
let logoBytes;
/** The logo as bytes (read once). pdfkit's bundled build cannot open a file path, but takes a Buffer anywhere. */
function logo() {
  if (logoBytes === undefined) logoBytes = fs.existsSync(LOGO) ? fs.readFileSync(LOGO) : null;
  return logoBytes;
}
// pdfkit's built-in fonts can't draw "₱", so PDFs use "PHP".
const php = (v) => `PHP ${Number(v ?? 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Start a PDF streamed straight into the HTTP response. */
function startPdf(res, filename, { landscape = false } = {}) {
  const doc = new PDFDocument({ size: 'A4', layout: landscape ? 'landscape' : 'portrait', margin: 40, bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  doc.pipe(res);
  return doc;
}

function header(doc, companyName, title, subtitle) {
  doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(16).text(companyName);
  doc.moveDown(0.2).font('Helvetica-Bold').fontSize(13).text(title);
  if (subtitle) doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(subtitle);
  doc.moveDown(0.6).strokeColor('#38bdf8').lineWidth(2).moveTo(doc.page.margins.left, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).stroke();
  doc.moveDown(0.8).fillColor('#000000');
}

/** Two-column label/value block. */
function keyValues(doc, rows) {
  const x = doc.page.margins.left;
  for (const [k, v] of rows) {
    const y = doc.y;
    doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(k, x, y, { width: 150 });
    doc.font('Helvetica').fontSize(10).fillColor('#000000').text(String(v ?? '—'), x + 160, y, { width: doc.page.width - x * 2 - 160 });
    doc.moveDown(0.35);
  }
  doc.x = x;
}

/** Simple table with header row, zebra striping, page breaks and repeated headers. */
function table(doc, columns, rows, { headerFill = '#e2e8f0', headerColor = '#000000', fontSize = 8 } = {}) {
  const left = doc.page.margins.left;
  const usable = doc.page.width - left - doc.page.margins.right;
  const totalWeight = columns.reduce((sum, c) => sum + (c.width ?? 1), 0);
  const widths = columns.map((c) => ((c.width ?? 1) / totalWeight) * usable);
  const pad = fontSize > 8 ? 5 : 3;
  const drawRow = (cells, { bold = false, fill, color = '#000000' } = {}) => {
    const heights = cells.map((cell, i) => doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize).heightOfString(String(cell ?? ''), { width: widths[i] - 6 }));
    const h = Math.max(...heights) + pad * 2;
    if (doc.y + h > doc.page.height - doc.page.margins.bottom) {
      doc.addPage();
      if (!bold) drawRow(columns.map((c) => c.label), { bold: true, fill: headerFill, color: headerColor });
    }
    const y = doc.y;
    if (fill) doc.rect(left, y, usable, h).fill(fill);
    let x = left;
    cells.forEach((cell, i) => {
      doc.fillColor(color).font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize)
        .text(String(cell ?? ''), x + 3, y + pad, { width: widths[i] - 6, align: columns[i].align ?? 'left' });
      x += widths[i];
    });
    doc.y = y + h;
    doc.x = left;
  };
  drawRow(columns.map((c) => c.label), { bold: true, fill: headerFill, color: headerColor });
  rows.forEach((r, idx) => drawRow(columns.map((c) => r[c.key]), { fill: idx % 2 ? '#f8fafc' : undefined }));
}

/**
 * "Generated … · Page 1 of 2" at the foot of every page. It sits inside the bottom margin, so the margin is
 * lifted while it is written: otherwise pdfkit sees text past the margin and starts a new, blank page.
 */
function footer(doc, note) {
  const range = doc.bufferedPageRange();
  const stamp = new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' });
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const y = doc.page.height - 28;
    const x = doc.page.margins.left;
    const width = doc.page.width - x - doc.page.margins.right;
    doc.font('Helvetica').fontSize(7).fillColor(MUTED);
    if (note) doc.text(note, x, y, { width, align: 'left', lineBreak: false });
    doc.text(`Generated ${stamp} · Page ${i + 1} of ${range.count}`, x, y, { width, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
}

/**
 * Letterhead: the logo on the left, the business name and contact lines on the right, and a thin sky-blue rule.
 * Falls back to the name in navy when the logo file is missing.
 */
function letterhead(doc, company) {
  const x = doc.page.margins.left;
  const right = doc.page.width - doc.page.margins.right;
  const top = doc.page.margins.top;
  if (logo()) doc.image(logo(), x, top, { height: 46 });
  else doc.font('Helvetica-Bold').fontSize(14).fillColor(NAVY).text(company.name, x, top + 14, { width: 260 });
  const place = company.address && company.city && company.address.includes(company.city) ? company.address : [company.address, company.city].filter(Boolean).join(', ');
  const lines = [company.phone, company.email, place].filter(Boolean);
  doc.font('Helvetica-Bold').fontSize(10).fillColor(NAVY).text(company.name ?? '', x + 200, top + 2, { width: right - x - 200, align: 'right' });
  doc.font('Helvetica').fontSize(8).fillColor(MUTED);
  for (const l of lines) doc.text(l, x + 200, doc.y + 1, { width: right - x - 200, align: 'right' });
  const y = Math.max(top + 54, doc.y + 8);
  doc.strokeColor(SKY).lineWidth(1.5).moveTo(x, y).lineTo(right, y).stroke();
  doc.x = x;
  doc.y = y + 16;
}

/** A small rounded label, e.g. a status. Returns its width. */
function pill(doc, text, x, y, { fill, color }) {
  doc.font('Helvetica-Bold').fontSize(8);
  const w = doc.widthOfString(text) + 14;
  doc.roundedRect(x, y, w, 16, 8).fill(fill);
  doc.fillColor(color).text(text, x, y + 4.5, { width: w, align: 'center', lineBreak: false });
  return w;
}

/** Section title with a short sky-blue underline. */
function sectionTitle(doc, text) {
  const x = doc.page.margins.left;
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(NAVY).text(text, x, doc.y);
  doc.strokeColor(SKY).lineWidth(1.5).moveTo(x, doc.y + 2).lineTo(x + 24, doc.y + 2).stroke();
  doc.y += 9;
}

/**
 * A light card holding label/value rows. Returns the card's bottom y.
 * `rows` are [label, value, { bold, color }].
 */
function card(doc, title, rows, x, y, width) {
  const pad = 12;
  const labelW = Math.min(110, width * 0.38);
  const valueW = width - pad * 2 - labelW;
  let h = pad + 16;
  for (const [, v, o] of rows) h += doc.font(o?.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).heightOfString(String(v ?? '—'), { width: valueW }) + 6;
  h += pad - 6;
  doc.roundedRect(x, y, width, h, 6).fillAndStroke('#f8fafc', LINE);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(NAVY).text(title.toUpperCase(), x + pad, y + pad, { width: width - pad * 2, characterSpacing: 0.6 });
  let cy = y + pad + 16;
  for (const [k, v, o] of rows) {
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(k, x + pad, cy + 0.5, { width: labelW - 6 });
    doc.font(o?.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(o?.color ?? '#0f172a').text(String(v ?? '—'), x + pad + labelW, cy, { width: valueW });
    cy = Math.max(cy + 12, doc.y) + 6;
  }
  return y + h;
}

module.exports = { startPdf, header, keyValues, table, footer, php, letterhead, pill, sectionTitle, card, NAVY, MUTED, SKY };
