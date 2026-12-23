const request = require('supertest');
const express = require('express');
const { signToken } = require('../../src/utils/jwt');
const {
  resolveItemGstProfile,
  computeInclusiveGstLineBreakdown,
  buildGstrReport,
} = require('../../src/utils/gstClassifier');

const mockIds = {
  SELLER_USER_ID: '11111111-1111-1111-1111-111111111111',
  SELLER_STORE_ID: 'aaaa1111-1111-1111-1111-111111111111',
};

const sellerToken = signToken({ userId: mockIds.SELLER_USER_ID, role: 'seller' });

const mockRows = {
  customerItems: [
    {
      invoice_number: 'INV-ORD-101',
      order_date: '2026-12-20T10:00:00Z',
      channel: 'CUSTOMER_APP',
      item_name: 'Fresh Tomatoes',
      quantity: 2,
      unit_price: 50,
      total_price: 100,
      listing_attributes: null,
      category_name: 'Fruits & Vegetables',
      mfg_gst_rate: null,
      mfg_hsn_code: null,
      mfg_category: null,
    },
    {
      invoice_number: 'INV-ORD-101',
      order_date: '2026-12-20T10:00:00Z',
      channel: 'CUSTOMER_APP',
      item_name: 'Coca cola',
      quantity: 1,
      unit_price: 118,
      total_price: 118,
      listing_attributes: null,
      category_name: 'Snacks & Packaged Foods',
      mfg_gst_rate: '18.00',
      mfg_hsn_code: '4001',
      mfg_category: 'Beverages',
    },
  ],
  b2bItems: [
    {
      invoice_number: 'PO-B2B-900',
      order_date: '2026-12-19T08:00:00Z',
      channel: 'B2B_OUTBOUND',
      item_name: 'Amul Pure Ghee 1L Tin',
      quantity: 1,
      unit_price: 560,
      total_price: 560,
      listing_attributes: null,
      category_name: 'Pure Desi Ghee',
      mfg_gst_rate: null,
      mfg_hsn_code: null,
      mfg_category: null,
    },
  ],
};

jest.mock('../../db', () => ({
  query: jest.fn(async (sql, params = []) => {
    const norm = sql.replace(/\s+/g, ' ').trim();
    if (norm.includes('FROM users u') && norm.includes('WHERE u.id = $1')) {
      if (params[0] === mockIds.SELLER_USER_ID) {
        return {
          rows: [{
            user_id: mockIds.SELLER_USER_ID,
            user_type: 'SELLER',
            user_status: 'ACTIVE',
            store_id: mockIds.SELLER_STORE_ID,
            seller_profile_id: 'sp-1',
            kyc_status: 'APPROVED',
          }],
        };
      }
      return { rows: [] };
    }

    if (norm.includes('FROM order_items oi')) {
      return { rows: mockRows.customerItems };
    }

    if (norm.includes('FROM b2b_purchase_items bpi')) {
      return { rows: mockRows.b2bItems };
    }

    return { rows: [] };
  }),
  connect: jest.fn(),
}));

const sellerRoutes = require('../../src/routes/seller');
const app = express();
app.use(express.json());
app.use('/api/v1/seller', sellerRoutes);

describe('GSTR Item-Level Classification & /analytics/gstr Endpoint', () => {
  it('prioritizes explicit catalog GST/HSN over category keywords and avoids Milk Soap false-0% match', () => {
    expect(
      resolveItemGstProfile({
        explicitGstRate: '18.00',
        explicitHsnCode: '4001',
        categoryName: 'Snacks',
        itemName: 'Coca cola',
      })
    ).toEqual({ gst_rate: 18, hsn_code: '4001', rate_source: 'CATALOG_EXPLICIT' });

    expect(
      resolveItemGstProfile({
        explicitGstRate: null,
        explicitHsnCode: null,
        categoryName: 'Personal Care',
        itemName: 'Milk Soap',
      })
    ).toEqual({ gst_rate: 18, hsn_code: '3401', rate_source: 'CATEGORY_INFERRED' });
  });

  it('splits GST-inclusive line amounts into exact taxable + CGST + SGST without rounding drift', () => {
    expect(computeInclusiveGstLineBreakdown({ grossAmount: 118, gstRate: 18 })).toEqual({
      taxable_value: 100,
      gst_rate: 18,
      cgst_rate: 9,
      cgst_amount: 9,
      sgst_rate: 9,
      sgst_amount: 9,
      total_tax: 18,
      gross_amount: 118,
    });

    const oddLine = computeInclusiveGstLineBreakdown({ grossAmount: 99, gstRate: 5 });
    expect(Number((oddLine.taxable_value + oddLine.cgst_amount + oddLine.sgst_amount).toFixed(2))).toBe(99);
  });

  it('GET /api/v1/seller/analytics/gstr returns itemized tax breakdown across 0%, 12%, and 18% slabs', async () => {
    const res = await request(app)
      .get('/api/v1/seller/analytics/gstr?period=LAST_30_DAYS')
      .set('Authorization', `Bearer ${sellerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const report = res.body.data;

    expect(report.items).toHaveLength(3);
    expect(report.summary).toEqual({
      period: 'LAST_30_DAYS',
      total_items: 3,
      total_invoices: 2,
      taxable_value: 700, // 100 (0%) + 100 (18%) + 500 (12%)
      cgst_amount: 39, // 0 + 9 + 30
      sgst_amount: 39, // 0 + 9 + 30
      total_tax: 78, // 0 + 18 + 60
      gross_amount: 778, // 100 + 118 + 560
    });

    const slab18 = report.slabs.find((s) => s.rate === 18);
    expect(slab18).toMatchObject({ item_count: 1, taxable_value: 100, total_tax: 18, gross_amount: 118 });
    const slab12 = report.slabs.find((s) => s.rate === 12);
    expect(slab12).toMatchObject({ item_count: 1, taxable_value: 500, total_tax: 60, gross_amount: 560 });
    const slab0 = report.slabs.find((s) => s.rate === 0);
    expect(slab0).toMatchObject({ item_count: 1, taxable_value: 100, total_tax: 0, gross_amount: 100 });
  });

  it('requires authentication for /analytics/gstr and returns empty summary gracefully', async () => {
    const unauthRes = await request(app).get('/api/v1/seller/analytics/gstr');
    expect(unauthRes.status).toBe(401);

    expect(buildGstrReport([], 'THIS_MONTH').summary).toEqual({
      period: 'THIS_MONTH',
      total_items: 0,
      total_invoices: 0,
      taxable_value: 0,
      cgst_amount: 0,
      sgst_amount: 0,
      total_tax: 0,
      gross_amount: 0,
    });
  });
});
