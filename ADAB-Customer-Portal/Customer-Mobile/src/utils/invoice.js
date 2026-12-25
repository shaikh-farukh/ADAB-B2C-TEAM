import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatStoreName } from '../constants/branding';

const ANDROID_DOWNLOAD_DIR_KEY = 'adab_android_downloads_dir_uri';

function uint8ArrayToBase64(bytes) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let base64 = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < len;
    const hasB2 = i + 2 < len;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    base64 += chars[(triplet >> 18) & 0x3f];
    base64 += chars[(triplet >> 12) & 0x3f];
    base64 += hasB1 ? chars[(triplet >> 6) & 0x3f] : '=';
    base64 += hasB2 ? chars[triplet & 0x3f] : '=';
  }
  return base64;
}

function numberToWords(amount) {
  if (!amount || Number(amount) === 0) return 'Zero Rupees Only';
  const units = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];

  const convertChunk = (num) => {
    let str = '';
    if (num >= 100) {
      str += `${units[Math.floor(num / 100)]} Hundred `;
      num %= 100;
    }
    if (num >= 20) {
      str += `${tens[Math.floor(num / 10)]} `;
      num %= 10;
    }
    if (num > 0) str += `${units[num]} `;
    return str.trim();
  };

  const num = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - num) * 100);
  const crore = Math.floor(num / 10000000);
  let rem = num % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  const hundreds = rem % 1000;

  let words = '';
  if (crore > 0) words += `${convertChunk(crore)} Crore `;
  if (lakh > 0) words += `${convertChunk(lakh)} Lakh `;
  if (thousand > 0) words += `${convertChunk(thousand)} Thousand `;
  if (hundreds > 0) words += convertChunk(hundreds);

  words = `${words.trim() || 'Zero'} Rupees`;
  if (paise > 0) words += ` and ${convertChunk(paise)} Paise`;
  return `${words} Only`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Normalizes /invoice + /invoice/download + fallback order state into a unified Tax Invoice view model.
 */
export function normalizeInvoiceModel({
  invoiceData = null,
  downloadData = null,
  order = null,
  tracking = null,
} = {}) {
  const inv = invoiceData?.invoice || {};
  const ord = invoiceData?.order || order || {};
  const seller =
    invoiceData?.seller ||
    downloadData?.seller || {
      store_name:
        invoiceData?.seller_orders?.[0]?.store_name ||
        order?.seller_orders?.[0]?.store_name ||
        tracking?.store?.name ||
        'ADAB Verified Store',
      address:
        invoiceData?.seller_orders?.[0]?.store_address ||
        tracking?.store?.address ||
        'Local Store Address',
      gstin:
        invoiceData?.seller_orders?.[0]?.gstin || '24AAACA1234A1Z5',
    };

  let rawAddr = order?.delivery_address || {};
  if (typeof rawAddr === 'string') {
    try {
      rawAddr = JSON.parse(rawAddr);
    } catch {
      rawAddr = { address_line: rawAddr };
    }
  }

  const buyer =
    invoiceData?.buyer ||
    downloadData?.buyer || {
      name: rawAddr.recipient_name || rawAddr.full_name || 'Customer',
      address:
        rawAddr.address_line ||
        rawAddr.address ||
        [rawAddr.city, rawAddr.state, rawAddr.pincode].filter(Boolean).join(', ') ||
        'Delivery Address',
      phone: rawAddr.phone || '',
      city: rawAddr.city || '',
      pincode: rawAddr.pincode || rawAddr.zip || '',
    };

  const itemsRaw =
    (Array.isArray(invoiceData?.items) && invoiceData.items.length > 0
      ? invoiceData.items
      : null) ||
    (Array.isArray(downloadData?.items) && downloadData.items.length > 0
      ? downloadData.items
      : null) ||
    (Array.isArray(order?.items) && order.items.length > 0
      ? order.items
      : null) ||
    (Array.isArray(order?.seller_orders)
      ? order.seller_orders.flatMap((s) => s.items || [])
      : []);

  const items = itemsRaw.map((it) => {
    const qty = Number(it.quantity || 1);
    const unitPrice = Number(it.unit_price ?? it.sell_price ?? it.price ?? 0);
    const totalPrice = Number(it.total_price ?? it.line_total ?? unitPrice * qty);
    return {
      name: it.product_name || it.title || it.name || 'Grocery Item',
      hsn: it.hsn_code || '210690',
      quantity: qty,
      unitPrice,
      totalPrice,
    };
  });

  const grandTotal = Number(
    ord.pricing?.grand_total ??
      ord.grand_total ??
      inv.total_amount ??
      order?.grand_total ??
      0
  );
  const taxSummary = downloadData?.tax_summary || {};
  const taxableAmount = Number(
    taxSummary.taxable_amount ?? (grandTotal / 1.05).toFixed(2)
  );
  const totalTax = Number(
    taxSummary.total_tax ?? inv.tax_amount ?? (grandTotal - taxableAmount).toFixed(2)
  );
  const cgstAmount = Number(taxSummary.cgst_amount ?? (totalTax / 2).toFixed(2));
  const sgstAmount = Number(taxSummary.sgst_amount ?? (totalTax / 2).toFixed(2));

  const orderNumber =
    ord.order_number || downloadData?.order_number || order?.order_number || 'N/A';
  const invoiceNumber =
    inv.invoice_number ||
    downloadData?.invoice_number ||
    `INV-${orderNumber}`;
  const rawDate =
    inv.generated_at || downloadData?.invoice_date || ord.created_at || Date.now();
  const formattedDate = new Date(rawDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return {
    invoiceNumber,
    formattedDate,
    orderNumber,
    paymentMethod: String(ord.payment_method || order?.payment_method || 'ONLINE').replace(
      /_/g,
      ' '
    ),
    paymentStatus: String(
      ord.payment_status || order?.payment_status || 'PENDING'
    ).toUpperCase(),
    seller: {
      storeName: formatStoreName(seller.store_name || 'ADAB Store'),
      address: seller.address || 'Local Neighbourhood Store',
      gstin: seller.gstin || '24AAACA1234A1Z5',
    },
    buyer: {
      name: buyer.name || 'Customer',
      address: [buyer.address, [buyer.city, buyer.pincode].filter(Boolean).join(' - ')]
        .filter(Boolean)
        .join(', '),
      phone: buyer.phone || '',
    },
    items,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    totalTax,
    grandTotal,
    amountInWords: numberToWords(grandTotal),
    filename: `ADAB_Tax_Invoice_${orderNumber}.pdf`,
  };
}

// ---------------------------------------------------------------------------
// Pure-JS A4 PDF 1.4 Generator (Zero dependencies, Web & React Native safe)
// ---------------------------------------------------------------------------

function sanitizePdfText(input) {
  return String(input ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[—–]/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfLiteral(input) {
  return sanitizePdfText(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text, maxChars) {
  const clean = sanitizePdfText(text);
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    if (!cur) {
      cur = word;
    } else if (cur.length + 1 + word.length <= maxChars) {
      cur += ` ${word}`;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// Approximate Type1 Helvetica proportional glyph width factor per character
function estimateTextWidth(str, fontSize, bold = false) {
  const clean = sanitizePdfText(str);
  let width = 0;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if ('iIl1!|.,:; '.includes(ch)) width += 0.28;
    else if ('fjrt()-/'.includes(ch)) width += 0.34;
    else if ('mwMW@#%'.includes(ch)) width += 0.82;
    else if (ch >= 'A' && ch <= 'Z') width += 0.68;
    else if (ch >= '0' && ch <= '9') width += 0.56;
    else width += 0.52;
  }
  return width * fontSize * (bold ? 1.05 : 1);
}

/**
 * Generates an A4 standards-compliant %PDF-1.4 binary Uint8Array for the GST Tax Invoice.
 */
export function buildInvoicePdfBytes(model) {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 36;
  const CONTENT_W = PAGE_W - MARGIN * 2; // 523.28

  const ops = [];
  const rgb = (hex) => {
    const h = hex.replace('#', '');
    const r = (parseInt(h.slice(0, 2), 16) / 255).toFixed(3);
    const g = (parseInt(h.slice(2, 4), 16) / 255).toFixed(3);
    const b = (parseInt(h.slice(4, 6), 16) / 255).toFixed(3);
    return `${r} ${g} ${b}`;
  };

  const fillRect = (x, y, w, h, hex) => {
    ops.push(`${rgb(hex)} rg`);
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  const strokeRect = (x, y, w, h, hex, lw = 0.75) => {
    ops.push(`${lw} w ${rgb(hex)} RG`);
    ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };

  const drawLine = (x1, y1, x2, y2, hex, lw = 0.75) => {
    ops.push(`${lw} w ${rgb(hex)} RG`);
    ops.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };

  const drawText = (text, x, y, { size = 10, bold = false, color = '#0F172A', align = 'left' } = {}) => {
    const safe = pdfLiteral(text);
    const fontKey = bold ? '/F2' : '/F1';
    let drawX = x;
    if (align === 'right') {
      drawX = x - estimateTextWidth(text, size, bold);
    } else if (align === 'center') {
      drawX = x - estimateTextWidth(text, size, bold) / 2;
    }
    ops.push('BT');
    ops.push(`${fontKey} ${size} Tf`);
    ops.push(`${rgb(color)} rg`);
    ops.push(`1 0 0 1 ${drawX.toFixed(2)} ${y.toFixed(2)} Tm`);
    ops.push(`(${safe}) Tj`);
    ops.push('ET');
  };

  // 1. Emerald Header Banner
  const bannerY = PAGE_H - 110; // 731.89
  fillRect(MARGIN, bannerY, CONTENT_W, 74, '#15803D');
  drawText('ADAB - Local Marketplace', MARGIN + 16, bannerY + 46, {
    size: 17,
    bold: true,
    color: '#FFFFFF',
  });
  drawText('GST TAX INVOICE (Original for Recipient)', MARGIN + 16, bannerY + 26, {
    size: 9.5,
    color: '#DCFCE7',
  });
  drawText(model.invoiceNumber, PAGE_W - MARGIN - 16, bannerY + 46, {
    size: 11,
    bold: true,
    color: '#FFFFFF',
    align: 'right',
  });
  drawText(`Date: ${model.formattedDate}`, PAGE_W - MARGIN - 16, bannerY + 28, {
    size: 9.5,
    color: '#DCFCE7',
    align: 'right',
  });

  // 2. Meta Strip
  const metaY = bannerY - 36;
  fillRect(MARGIN, metaY, CONTENT_W, 28, '#F0FDF4');
  strokeRect(MARGIN, metaY, CONTENT_W, 28, '#BBF7D0', 0.8);
  drawText(`Order Ref: #${model.orderNumber}`, MARGIN + 12, metaY + 10, {
    size: 9,
    bold: true,
    color: '#14532D',
  });
  drawText(`Seller GSTIN: ${model.seller.gstin}`, MARGIN + 225, metaY + 10, {
    size: 9,
    bold: true,
    color: '#14532D',
  });
  drawText(`${model.paymentMethod} | ${model.paymentStatus}`, PAGE_W - MARGIN - 12, metaY + 10, {
    size: 9,
    bold: true,
    color: '#15803D',
    align: 'right',
  });

  // 3. Sold By & Customer Bill-To Cards
  const colW = (CONTENT_W - 14) / 2;
  const partyH = 92;
  const partyY = metaY - partyH - 12;

  fillRect(MARGIN, partyY, colW, partyH, '#F8FAFC');
  strokeRect(MARGIN, partyY, colW, partyH, '#E2E8F0', 0.8);
  drawText('SOLD BY (SELLER)', MARGIN + 12, partyY + partyH - 16, {
    size: 8,
    bold: true,
    color: '#15803D',
  });
  drawText(model.seller.storeName, MARGIN + 12, partyY + partyH - 32, {
    size: 10.5,
    bold: true,
  });
  const sellerAddrLines = wrapLines(model.seller.address, 40).slice(0, 3);
  sellerAddrLines.forEach((ln, i) => {
    drawText(ln, MARGIN + 12, partyY + partyH - 46 - i * 12, {
      size: 8.8,
      color: '#475569',
    });
  });
  drawText(`GSTIN: ${model.seller.gstin}`, MARGIN + 12, partyY + 10, {
    size: 8.5,
    bold: true,
    color: '#0F172A',
  });

  const rightColX = MARGIN + colW + 14;
  fillRect(rightColX, partyY, colW, partyH, '#F8FAFC');
  strokeRect(rightColX, partyY, colW, partyH, '#E2E8F0', 0.8);
  drawText('CUSTOMER BILL-TO', rightColX + 12, partyY + partyH - 16, {
    size: 8,
    bold: true,
    color: '#15803D',
  });
  drawText(model.buyer.name, rightColX + 12, partyY + partyH - 32, {
    size: 10.5,
    bold: true,
  });
  const buyerAddrLines = wrapLines(model.buyer.address, 40).slice(0, 3);
  buyerAddrLines.forEach((ln, i) => {
    drawText(ln, rightColX + 12, partyY + partyH - 46 - i * 12, {
      size: 8.8,
      color: '#475569',
    });
  });
  if (model.buyer.phone) {
    drawText(`Phone: ${model.buyer.phone}`, rightColX + 12, partyY + 10, {
      size: 8.5,
      bold: true,
      color: '#0F172A',
    });
  }

  // 4. Itemized Table
  let curY = partyY - 16;
  const tableTopY = curY;
  const headerH = 24;
  fillRect(MARGIN, curY - headerH, CONTENT_W, headerH, '#F0FDF4');
  drawLine(MARGIN, curY - headerH, PAGE_W - MARGIN, curY - headerH, '#15803D', 1);

  const colIdxX = MARGIN + 14;
  const colNameX = MARGIN + 40;
  const colQtyX = MARGIN + 340;
  const colRateX = MARGIN + 432;
  const colTotX = PAGE_W - MARGIN - 12;

  drawText('#', colIdxX, curY - 15, { size: 8.5, bold: true, color: '#14532D' });
  drawText('ITEM DESCRIPTION', colNameX, curY - 15, { size: 8.5, bold: true, color: '#14532D' });
  drawText('QTY', colQtyX, curY - 15, { size: 8.5, bold: true, color: '#14532D', align: 'center' });
  drawText('RATE', colRateX, curY - 15, { size: 8.5, bold: true, color: '#14532D', align: 'right' });
  drawText('TOTAL', colTotX, curY - 15, { size: 8.5, bold: true, color: '#14532D', align: 'right' });
  curY -= headerH;

  const itemsList = model.items.length > 0 ? model.items : [{ name: 'Consolidated Order Items', hsn: '210690', quantity: 1, unitPrice: model.grandTotal, totalPrice: model.grandTotal }];

  itemsList.forEach((it, idx) => {
    const nameLines = wrapLines(it.name, 42).slice(0, 2);
    const rowH = 24 + (nameLines.length - 1) * 11;
    if (curY - rowH < 185) return; // Keep space for summary on single A4 page

    drawText(String(idx + 1), colIdxX, curY - 13, { size: 9, color: '#475569' });
    nameLines.forEach((ln, li) => {
      drawText(ln, colNameX, curY - 12 - li * 11, { size: 9.2, bold: true, color: '#0F172A' });
    });
    drawText(`HSN: ${it.hsn}`, colNameX, curY - 12 - nameLines.length * 10.5, {
      size: 7.8,
      color: '#64748B',
    });
    drawText(String(it.quantity), colQtyX, curY - 13, { size: 9, color: '#0F172A', align: 'center' });
    drawText(`Rs. ${it.unitPrice.toFixed(2)}`, colRateX, curY - 13, { size: 9, color: '#475569', align: 'right' });
    drawText(`Rs. ${it.totalPrice.toFixed(2)}`, colTotX, curY - 13, { size: 9.2, bold: true, color: '#0F172A', align: 'right' });

    curY -= rowH;
    drawLine(MARGIN, curY, PAGE_W - MARGIN, curY, '#E2E8F0', 0.6);
  });

  strokeRect(MARGIN, curY, CONTENT_W, tableTopY - curY, '#CBD5E1', 0.8);

  // 5. GST Tax Summary Box (Right-aligned)
  const sumW = 244;
  const sumH = 112;
  const sumX = PAGE_W - MARGIN - sumW;
  const sumY = Math.max(curY - sumH - 16, 108);

  fillRect(sumX, sumY, sumW, sumH, '#F0FDF4');
  strokeRect(sumX, sumY, sumW, sumH, '#BBF7D0', 0.9);

  const summaryRows = [
    ['Taxable Value', `Rs. ${model.taxableAmount.toFixed(2)}`],
    ['CGST (2.5%)', `Rs. ${model.cgstAmount.toFixed(2)}`],
    ['SGST (2.5%)', `Rs. ${model.sgstAmount.toFixed(2)}`],
    ['Total GST (5%)', `Rs. ${model.totalTax.toFixed(2)}`],
  ];
  summaryRows.forEach(([label, val], i) => {
    const rowY = sumY + sumH - 18 - i * 16;
    drawText(label, sumX + 12, rowY, { size: 9, color: '#475569' });
    drawText(val, sumX + sumW - 12, rowY, { size: 9, bold: true, color: '#0F172A', align: 'right' });
  });

  drawLine(sumX + 10, sumY + 32, sumX + sumW - 10, sumY + 32, '#86EFAC', 0.9);
  drawText('Grand Total', sumX + 12, sumY + 13, { size: 11.5, bold: true, color: '#0F172A' });
  drawText(`Rs. ${model.grandTotal.toFixed(2)}`, sumX + sumW - 12, sumY + 13, {
    size: 12.5,
    bold: true,
    color: '#15803D',
    align: 'right',
  });

  // 6. Amount in Words (Left of summary / below)
  const wordsBoxW = CONTENT_W - sumW - 16;
  const wordsLines = wrapLines(model.amountInWords, 36);
  fillRect(MARGIN, sumY + sumH - 58, wordsBoxW, 58, '#F8FAFC');
  strokeRect(MARGIN, sumY + sumH - 58, wordsBoxW, 58, '#E2E8F0', 0.8);
  drawText('AMOUNT IN WORDS', MARGIN + 10, sumY + sumH - 16, {
    size: 7.5,
    bold: true,
    color: '#15803D',
  });
  wordsLines.slice(0, 3).forEach((ln, i) => {
    drawText(ln, MARGIN + 10, sumY + sumH - 30 - i * 12, {
      size: 9,
      bold: true,
      color: '#0F172A',
    });
  });

  // 7. Footer
  drawLine(MARGIN, 56, PAGE_W - MARGIN, 56, '#E2E8F0', 0.7);
  drawText('Computer generated GST tax invoice - no signature required.', MARGIN, 40, {
    size: 8.5,
    color: '#64748B',
  });
  drawText('ADAB Neighbourhood Commerce', PAGE_W - MARGIN, 40, {
    size: 8.5,
    bold: true,
    color: '#15803D',
    align: 'right',
  });

  const streamContent = ops.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [5 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `5 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    `6 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function buildInvoiceHtml(model) {
  const rows = model.items
    .map(
      (it, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>
          <strong>${escapeHtml(it.name)}</strong><br/>
          <span style="color:#64748B;font-size:10px;">HSN: ${escapeHtml(it.hsn)}</span>
        </td>
        <td style="text-align:center;">${it.quantity}</td>
        <td style="text-align:right;">₹${it.unitPrice.toFixed(2)}</td>
        <td style="text-align:right;"><strong>₹${it.totalPrice.toFixed(2)}</strong></td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Tax Invoice - ${escapeHtml(model.invoiceNumber)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { margin: 0; padding: 24px; color: #0F172A; background: #fff; font-size: 12px; }
    .banner { background: #15803D; color: #fff; padding: 14px 18px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 16px 0; }
    .box { border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px; background: #F8FAFC; }
    .label { font-size: 10px; color: #64748B; font-weight: 700; text-transform: uppercase; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; border: 1px solid #E2E8F0; }
    th { background: #F1F5F9; padding: 8px; font-size: 11px; text-align: left; border-bottom: 1px solid #CBD5E1; }
    td { padding: 8px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
    .summary { margin-top: 16px; margin-left: auto; max-width: 300px; border: 1px solid #BBF7D0; background: #F0FDF4; border-radius: 10px; padding: 12px; }
    .sum-row { display: flex; justify-content: space-between; margin-bottom: 5px; }
    .sum-total { border-top: 1px solid #86EFAC; padding-top: 8px; margin-top: 6px; font-size: 14px; font-weight: 800; color: #15803D; }
    .footer { margin-top: 24px; font-size: 10px; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 10px; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <div style="font-size:17px;font-weight:800;">ADAB — Local Marketplace</div>
      <div style="font-size:11px;opacity:0.9;">GST Tax Invoice (Original for Recipient)</div>
    </div>
    <div style="text-align:right;">
      <div style="font-weight:800;">${escapeHtml(model.invoiceNumber)}</div>
      <div style="font-size:11px;">Date: ${escapeHtml(model.formattedDate)}</div>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <div class="label">Sold By (Seller)</div>
      <strong>${escapeHtml(model.seller.storeName)}</strong><br/>
      ${escapeHtml(model.seller.address)}<br/>
      GSTIN: <strong>${escapeHtml(model.seller.gstin)}</strong>
    </div>
    <div class="box">
      <div class="label">Bill To / Ship To</div>
      <strong>${escapeHtml(model.buyer.name)}</strong><br/>
      ${escapeHtml(model.buyer.address)}<br/>
      ${model.buyer.phone ? `Phone: ${escapeHtml(model.buyer.phone)}<br/>` : ''}
      Order #: <strong>${escapeHtml(model.orderNumber)}</strong> · ${escapeHtml(model.paymentMethod)} (${escapeHtml(model.paymentStatus)})
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="text-align:center;width:36px;">#</th>
        <th>Item</th>
        <th style="text-align:center;width:54px;">Qty</th>
        <th style="text-align:right;width:85px;">Rate</th>
        <th style="text-align:right;width:90px;">Total</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="summary">
    <div class="sum-row"><span>Taxable Amount</span><span>₹${model.taxableAmount.toFixed(2)}</span></div>
    <div class="sum-row"><span>CGST (2.5%)</span><span>₹${model.cgstAmount.toFixed(2)}</span></div>
    <div class="sum-row"><span>SGST (2.5%)</span><span>₹${model.sgstAmount.toFixed(2)}</span></div>
    <div class="sum-row"><span><strong>Total Tax (5% GST)</strong></span><span><strong>₹${model.totalTax.toFixed(2)}</strong></span></div>
    <div class="sum-row sum-total"><span>Grand Total</span><span>₹${model.grandTotal.toFixed(2)}</span></div>
  </div>
  <div style="margin-top:12px;font-size:11px;"><strong>Amount in Words:</strong> ${escapeHtml(model.amountInWords)}</div>
  <div class="footer">
    <span>Computer generated GST tax invoice — no signature required.</span>
    <span>ADAB Neighbourhood Commerce</span>
  </div>
</body>
</html>`;
}

/**
 * Downloads the GST Tax Invoice as a .pdf file on Web, Android, and iOS,
 * or opens the native Print / Save-as-PDF dialog when mode === 'print'.
 */
export async function downloadInvoiceDocument(model, mode = 'download') {
  const safeFilename = (
    model.filename || `ADAB_Tax_Invoice_${model.orderNumber}.pdf`
  ).replace(/[^a-zA-Z0-9._-]/g, '_');
  const finalFilename = safeFilename.toLowerCase().endsWith('.pdf')
    ? safeFilename
    : `${safeFilename}.pdf`;

  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof document !== 'undefined'
  ) {
    if (mode === 'print') {
      const html = buildInvoiceHtml(model);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            try {
              document.body.removeChild(iframe);
            } catch {}
          }, 1500);
        }, 250);
      }
      return { saved: true, message: 'Print / Save PDF dialog opened' };
    }

    const pdfBytes = buildInvoicePdfBytes(model);
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = finalFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { saved: true, message: `Downloaded ${finalFilename}` };
  }

  const Print = require('expo-print');

  if (mode === 'print') {
    await Print.printAsync({ html: buildInvoiceHtml(model) });
    return { saved: true, message: 'Print / Save PDF dialog opened' };
  }

  const { File, Paths } = require('expo-file-system');
  const legacyFs = require('expo-file-system/legacy');
  const Sharing = require('expo-sharing');

  // Generate a real .pdf binary first (prefer native HTML->PDF renderer, fallback to pure-JS %PDF-1.4 bytes)
  let base64Pdf = '';
  let pdfBytes = null;
  const docFile = new File(Paths.document, finalFilename);

  try {
    const printed = await Print.printToFileAsync({
      html: buildInvoiceHtml(model),
      width: 595,
      height: 842,
      base64: true,
    });
    if (printed?.base64) {
      base64Pdf = printed.base64;
    }
    if (printed?.uri) {
      const generatedFile = new File(printed.uri);
      await generatedFile.copy(docFile, { overwrite: true });
      if (!base64Pdf) {
        base64Pdf = await generatedFile.base64();
      }
    }
  } catch {
    // Fall back to deterministic %PDF-1.4 generator below
  }

  if (!docFile.exists || !base64Pdf) {
    pdfBytes = buildInvoicePdfBytes(model);
    base64Pdf = uint8ArrayToBase64(pdfBytes);
    docFile.create({ intermediates: true, overwrite: true });
    await docFile.write(pdfBytes);
  }

  if (Platform.OS === 'android' && legacyFs?.StorageAccessFramework) {
    const SAF = legacyFs.StorageAccessFramework;
    const baseNameNoExt = finalFilename.replace(/\.pdf$/i, '');

    const writeToSaf = async (dirUri) => {
      const targetUri = await SAF.createFileAsync(
        dirUri,
        baseNameNoExt,
        'application/pdf'
      );
      await SAF.writeAsStringAsync(targetUri, base64Pdf, {
        encoding: 'base64',
      });
      return targetUri;
    };

    try {
      let savedDirUri = await AsyncStorage.getItem(ANDROID_DOWNLOAD_DIR_KEY);
      let wroteUri = null;

      if (savedDirUri) {
        try {
          wroteUri = await writeToSaf(savedDirUri);
        } catch {
          savedDirUri = null;
          await AsyncStorage.removeItem(ANDROID_DOWNLOAD_DIR_KEY);
        }
      }

      if (!wroteUri) {
        const initialDownloadsUri = SAF.getUriForDirectoryInRoot('Download');
        const perm = await SAF.requestDirectoryPermissionsAsync(
          initialDownloadsUri
        );
        if (perm?.granted && perm?.directoryUri) {
          await AsyncStorage.setItem(
            ANDROID_DOWNLOAD_DIR_KEY,
            perm.directoryUri
          );
          wroteUri = await writeToSaf(perm.directoryUri);
        } else {
          // User declined folder selection; open PDF directly in device PDF viewer instead of text share
          if (await docFile.canPreview({ mimeType: 'application/pdf' })) {
            await docFile.preview({
              mimeType: 'application/pdf',
              title: finalFilename,
            });
            return { saved: true, message: `Opened ${finalFilename}` };
          }
          return {
            saved: false,
            cancelled: true,
            message: 'Select a folder (such as Downloads) to save the PDF',
          };
        }
      }

      // Open the saved PDF in device PDF viewer when available
      if (await docFile.canPreview({ mimeType: 'application/pdf' })) {
        await docFile.preview({
          mimeType: 'application/pdf',
          title: finalFilename,
        });
      }
      return {
        saved: true,
        uri: wroteUri,
        message: `Saved ${finalFilename} to device storage`,
      };
    } catch {
      // Fallback: open in PDF viewer or share actual .pdf file (never plain text)
      try {
        if (await docFile.canPreview({ mimeType: 'application/pdf' })) {
          await docFile.preview({
            mimeType: 'application/pdf',
            title: finalFilename,
          });
          return { saved: true, message: `Opened ${finalFilename}` };
        }
      } catch {}
    }
  }

  // iOS or Android fallback: share/save actual PDF file (UTI/MIME application/pdf)
  if (await docFile.canPreview({ mimeType: 'application/pdf' })) {
    try {
      await docFile.preview({
        mimeType: 'application/pdf',
        title: finalFilename,
      });
      return { saved: true, message: `Opened ${finalFilename}` };
    } catch {}
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(docFile.uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: `Save ${finalFilename}`,
    });
    return { saved: true, message: `Exported ${finalFilename}` };
  }

  throw new Error('No PDF viewer or file save handler available on this device');
}
