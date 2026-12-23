/**
 * Indian GST & HSN classification helper for seller catalog & order line items.
 * Priority:
 *   1. Explicit listing attribute / linked manufacturer product GST rate & HSN code
 *   2. Category name slab inference (preferred over ambiguous item title tokens)
 *   3. Item name slab inference -> fallback 5%
 */

const CATEGORY_SLAB_RULES = [
  {
    rate: 28,
    defaultHsn: '2202',
    pattern: /\b(energy\s*drinks?|luxury|aerated|tobacco)\b/i,
    hsnOverrides: [],
  },
  {
    rate: 18,
    defaultHsn: '2106',
    pattern: /\b(personal\s*care|soaps?|shampoos?|toothpastes?|cosmetics?|detergents?|cleaners?|cleaning|sanit[a-z]*|beverages?|sodas?|colas?|soft\s*drinks?|biscuits?|baker(?:y|ies)|cookies?|snacks?|chips|chocolates?|confectioner(?:y|ies)|ice\s*creams?|packaged\s*foods?)\b/i,
    hsnOverrides: [
      { match: /\b(soaps?|detergents?|cleaners?)\b/i, hsn: '3401' },
      { match: /\b(shampoos?|toothpastes?|personal\s*care|cosmetics?)\b/i, hsn: '3305' },
      { match: /\b(beverages?|sodas?|colas?|soft\s*drinks?)\b/i, hsn: '2202' },
      { match: /\b(biscuits?|baker(?:y|ies)|cookies?)\b/i, hsn: '1905' },
      { match: /\b(chocolates?|confectioner(?:y|ies))\b/i, hsn: '1806' },
    ],
  },
  {
    rate: 12,
    defaultHsn: '2103',
    pattern: /\b(ghee|butters?|cheeses?|namkeens?|bhujias?|jams?|ketchups?|sauces?|juices?|dry\s*fruits?|almonds?|cashews?|raisins?)\b/i,
    hsnOverrides: [
      { match: /\b(ghee|butters?|cheeses?)\b/i, hsn: '0405' },
      { match: /\b(jams?|juices?)\b/i, hsn: '2007' },
    ],
  },
  {
    rate: 5,
    defaultHsn: '0910',
    pattern: /\b(masalas?|spices?|oils?|sugars?|jagger(?:y|ies)|teas?|coffees?|honey|pastas?|macaronis?|vermicelli|noodles?|pickles?|papads?|poha)\b/i,
    hsnOverrides: [
      { match: /\b(oils?|mustard|sunflower|groundnut)\b/i, hsn: '1507' },
      { match: /\b(teas?|coffees?)\b/i, hsn: '0902' },
      { match: /\b(sugars?|jagger(?:y|ies))\b/i, hsn: '1701' },
      { match: /\b(pastas?|macaronis?|vermicelli|noodles?)\b/i, hsn: '1902' },
    ],
  },
  {
    rate: 0,
    defaultHsn: '0709',
    pattern: /\b(fruits?|vegetables?|veggies?|produce|tomato(?:es)?|potato(?:es)?|onions?|fresh\s*milk|milk|curds?|paneer|breads?|eggs?|fish|meat|poultry|mutton|chicken|salts?|rice|wheats?|flours?|attas?|dals?|pulses?|grains?|staples?)\b/i,
    hsnOverrides: [
      { match: /\b(fish|marine|seafood|prawns?)\b/i, hsn: '0302' },
      { match: /\b(milk|curds?|paneer|dairy)\b/i, hsn: '0401' },
      { match: /\b(eggs?)\b/i, hsn: '0407' },
      { match: /\b(rice|basmati)\b/i, hsn: '1006' },
      { match: /\b(wheats?|flours?|attas?)\b/i, hsn: '1101' },
      { match: /\b(salts?)\b/i, hsn: '2501' },
      { match: /\b(breads?)\b/i, hsn: '1905' },
    ],
  },
];

function parseExplicitRate(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) return null;
  return Number(num.toFixed(2));
}

function findMatchingRule(text) {
  if (!text) return null;
  for (const rule of CATEGORY_SLAB_RULES) {
    if (rule.pattern.test(text)) return rule;
  }
  return null;
}

function resolveItemGstProfile({ explicitGstRate, explicitHsnCode, categoryName, itemName } = {}) {
  const catText = String(categoryName || '').trim();
  const itemText = String(itemName || '').trim();
  const combinedText = `${catText} ${itemText}`.trim();

  // Prefer category classification first so tokens like "Milk Soap" under "Personal Care" classify as 18%, not 0%
  const matchedRule = findMatchingRule(catText) || findMatchingRule(itemText);

  const gstRate = parseExplicitRate(explicitGstRate) ?? (matchedRule ? matchedRule.rate : 5);

  let hsnCode = typeof explicitHsnCode === 'string' && explicitHsnCode.trim()
    ? explicitHsnCode.trim()
    : '';
  if (!hsnCode && matchedRule) {
    const override = matchedRule.hsnOverrides.find((entry) => entry.match.test(combinedText));
    hsnCode = override ? override.hsn : matchedRule.defaultHsn;
  }
  if (!hsnCode) {
    hsnCode = gstRate === 0 ? '0709' : gstRate === 12 ? '2103' : gstRate === 18 ? '2106' : '2106';
  }

  return {
    gst_rate: gstRate,
    hsn_code: hsnCode,
    rate_source: parseExplicitRate(explicitGstRate) !== null ? 'CATALOG_EXPLICIT' : (matchedRule ? 'CATEGORY_INFERRED' : 'DEFAULT_5_PCT'),
  };
}

function computeInclusiveGstLineBreakdown({ grossAmount, gstRate }) {
  const gross = Math.max(0, Number(Number(grossAmount || 0).toFixed(2)));
  const rate = Math.max(0, Number(gstRate || 0));

  const taxable = rate > 0
    ? Number((gross / (1 + rate / 100)).toFixed(2))
    : gross;
  const totalTax = Number((gross - taxable).toFixed(2));
  const halfRate = Number((rate / 2).toFixed(2));
  const cgstAmount = Number((totalTax / 2).toFixed(2));
  const sgstAmount = Number((totalTax - cgstAmount).toFixed(2));

  return {
    taxable_value: taxable,
    gst_rate: rate,
    cgst_rate: halfRate,
    cgst_amount: cgstAmount,
    sgst_rate: halfRate,
    sgst_amount: sgstAmount,
    total_tax: totalTax,
    gross_amount: gross,
  };
}

function buildGstrReport(rawLines = [], period = 'LAST_30_DAYS') {
  const slabBuckets = new Map([
    [0, { rate: 0, item_count: 0, taxable_value: 0, cgst_amount: 0, sgst_amount: 0, total_tax: 0, gross_amount: 0 }],
    [5, { rate: 5, item_count: 0, taxable_value: 0, cgst_amount: 0, sgst_amount: 0, total_tax: 0, gross_amount: 0 }],
    [12, { rate: 12, item_count: 0, taxable_value: 0, cgst_amount: 0, sgst_amount: 0, total_tax: 0, gross_amount: 0 }],
    [18, { rate: 18, item_count: 0, taxable_value: 0, cgst_amount: 0, sgst_amount: 0, total_tax: 0, gross_amount: 0 }],
    [28, { rate: 28, item_count: 0, taxable_value: 0, cgst_amount: 0, sgst_amount: 0, total_tax: 0, gross_amount: 0 }],
  ]);

  const invoiceSet = new Set();
  const items = [];

  for (const row of rawLines) {
    const qty = Number(row.quantity || 1);
    const unitPrice = Number(row.unit_price || 0);
    const gross = Number(row.total_price ?? qty * unitPrice);
    const attrs = row.listing_attributes && typeof row.listing_attributes === 'object'
      ? row.listing_attributes
      : {};

    const gstProfile = resolveItemGstProfile({
      explicitGstRate: attrs.gst_rate ?? row.mfg_gst_rate,
      explicitHsnCode: attrs.hsn_code ?? row.mfg_hsn_code,
      categoryName: row.category_name || row.mfg_category,
      itemName: row.item_name,
    });

    const tax = computeInclusiveGstLineBreakdown({
      grossAmount: gross,
      gstRate: gstProfile.gst_rate,
    });

    const invoiceNumber = row.invoice_number || 'INV-UNKNOWN';
    invoiceSet.add(invoiceNumber);

    items.push({
      invoice_number: invoiceNumber,
      order_date: row.order_date || null,
      channel: row.channel || 'CUSTOMER_APP',
      item_name: row.item_name || 'Item',
      hsn_code: gstProfile.hsn_code,
      category_name: row.category_name || row.mfg_category || 'General',
      quantity: qty,
      unit_price: Number(unitPrice.toFixed(2)),
      ...tax,
      rate_source: gstProfile.rate_source,
    });

    if (!slabBuckets.has(tax.gst_rate)) {
      slabBuckets.set(tax.gst_rate, {
        rate: tax.gst_rate,
        item_count: 0,
        taxable_value: 0,
        cgst_amount: 0,
        sgst_amount: 0,
        total_tax: 0,
        gross_amount: 0,
      });
    }
    const bucket = slabBuckets.get(tax.gst_rate);
    bucket.item_count += 1;
    bucket.taxable_value = Number((bucket.taxable_value + tax.taxable_value).toFixed(2));
    bucket.cgst_amount = Number((bucket.cgst_amount + tax.cgst_amount).toFixed(2));
    bucket.sgst_amount = Number((bucket.sgst_amount + tax.sgst_amount).toFixed(2));
    bucket.total_tax = Number((bucket.total_tax + tax.total_tax).toFixed(2));
    bucket.gross_amount = Number((bucket.gross_amount + tax.gross_amount).toFixed(2));
  }

  const slabs = Array.from(slabBuckets.values()).sort((a, b) => a.rate - b.rate);
  const summary = slabs.reduce(
    (acc, slab) => ({
      period,
      total_items: acc.total_items + slab.item_count,
      total_invoices: invoiceSet.size,
      taxable_value: Number((acc.taxable_value + slab.taxable_value).toFixed(2)),
      cgst_amount: Number((acc.cgst_amount + slab.cgst_amount).toFixed(2)),
      sgst_amount: Number((acc.sgst_amount + slab.sgst_amount).toFixed(2)),
      total_tax: Number((acc.total_tax + slab.total_tax).toFixed(2)),
      gross_amount: Number((acc.gross_amount + slab.gross_amount).toFixed(2)),
    }),
    {
      period,
      total_items: 0,
      total_invoices: invoiceSet.size,
      taxable_value: 0,
      cgst_amount: 0,
      sgst_amount: 0,
      total_tax: 0,
      gross_amount: 0,
    }
  );

  return { period, items, slabs, summary };
}

module.exports = {
  resolveItemGstProfile,
  computeInclusiveGstLineBreakdown,
  buildGstrReport,
};
