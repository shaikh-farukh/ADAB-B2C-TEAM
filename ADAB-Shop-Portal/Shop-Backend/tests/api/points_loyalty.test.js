const request = require('supertest');
const express = require('express');
const { signToken } = require('../../src/utils/jwt');

jest.mock('../../src/services/notificationProducer', () => ({
  orderEvent: jest.fn().mockResolvedValue(true),
  returnEvent: jest.fn().mockResolvedValue(true),
  stockAlert: jest.fn().mockResolvedValue(true),
  settlementEvent: jest.fn().mockResolvedValue(true),
  kycEvent: jest.fn().mockResolvedValue(true),
  systemAlert: jest.fn().mockResolvedValue(true),
}));

const mockIds = {
  BUYER_USER_ID: '11111111-1111-1111-1111-111111111111',
  BUYER_STORE_ID: 'aaaa1111-1111-1111-1111-111111111111',
  SUPPLIER_USER_ID: '22222222-2222-2222-2222-222222222222',
  SUPPLIER_STORE_ID: 'bbbb2222-2222-2222-2222-222222222222',
  LISTING_ID: '33333333-3333-3333-3333-333333333333',
  MASTER_CAT_ID: '44444444-4444-4444-4444-444444444444',
};
const { BUYER_USER_ID, BUYER_STORE_ID, SUPPLIER_USER_ID, SUPPLIER_STORE_ID, LISTING_ID, MASTER_CAT_ID } = mockIds;

const buyerToken = signToken({ userId: BUYER_USER_ID, role: 'seller' });
const supplierToken = signToken({ userId: SUPPLIER_USER_ID, role: 'seller' });

const mockState = {
  accounts: new Map(),
  ledger: [],
  purchaseOrders: [],
  bulkOrders: [],
  creditUtilized: 0,
  listingStock: 50,
};

function resetMockState(initialBalance = 600, initialLifetime = 800) {
  mockState.accounts = new Map([
    [BUYER_USER_ID, {
      user_id: BUYER_USER_ID,
      points_balance: initialBalance,
      lifetime_earned: initialLifetime,
      tier: 'SILVER',
    }],
  ]);
  mockState.ledger = [
    {
      id: 'led-init-1',
      user_id: BUYER_USER_ID,
      points_change: 800,
      transaction_type: 'EARN_ORDER',
      reference_id: 'ORD-INIT',
      balance_after: 800,
      created_at: new Date().toISOString(),
    },
    {
      id: 'led-init-2',
      user_id: BUYER_USER_ID,
      points_change: -200,
      transaction_type: 'REDEEM_ORDER',
      reference_id: 'PO-INIT',
      balance_after: 600,
      created_at: new Date().toISOString(),
    },
  ];
  mockState.purchaseOrders = [];
  mockState.bulkOrders = [];
  mockState.creditUtilized = 0;
  mockState.listingStock = 50;
}

function mockRunQuery(sql, params = []) {
  const norm = sql.replace(/\s+/g, ' ').trim();

  // Auth user lookup
  if (norm.includes('FROM users u') && norm.includes('WHERE u.id = $1')) {
    const uid = params[0];
    if (uid === mockIds.BUYER_USER_ID) {
      return { rows: [{ user_id: mockIds.BUYER_USER_ID, user_type: 'SELLER', user_status: 'ACTIVE', store_id: mockIds.BUYER_STORE_ID, seller_profile_id: 'sp-1', kyc_status: 'APPROVED' }] };
    }
    if (uid === mockIds.SUPPLIER_USER_ID) {
      return { rows: [{ user_id: mockIds.SUPPLIER_USER_ID, user_type: 'SELLER', user_status: 'ACTIVE', store_id: mockIds.SUPPLIER_STORE_ID, seller_profile_id: 'sp-2', kyc_status: 'APPROVED' }] };
    }
    return { rows: [] };
  }

  // getStoreOwnerUserId
  if (norm.includes('SELECT sp.user_id FROM stores s JOIN seller_profiles sp')) {
    if (params[0] === mockIds.BUYER_STORE_ID) return { rows: [{ user_id: mockIds.BUYER_USER_ID }] };
    if (params[0] === mockIds.SUPPLIER_STORE_ID) return { rows: [{ user_id: mockIds.SUPPLIER_USER_ID }] };
    return { rows: [] };
  }

  // Rewards account SELECT / FOR UPDATE
  if (norm.includes('FROM rewards_accounts WHERE user_id = $1')) {
    const acct = mockState.accounts.get(params[0]);
    return { rows: acct ? [{ ...acct }] : [] };
  }

  // Total redeemed sum
  if (norm.includes('FROM rewards_ledger WHERE user_id = $1 AND points_change < 0')) {
    const total = mockState.ledger
      .filter((l) => l.user_id === params[0] && l.points_change < 0)
      .reduce((acc, l) => acc + Math.abs(l.points_change), 0);
    return { rows: [{ total_redeemed: total }] };
  }

  // Expiring credits sum
  if (norm.includes('AS expiring_credits FROM rewards_ledger')) {
    return { rows: [{ expiring_credits: 0 }] };
  }

  // History lookup
  if (norm.includes('FROM rewards_ledger WHERE user_id = $1 ORDER BY created_at DESC')) {
    return { rows: mockState.ledger.filter((l) => l.user_id === params[0]) };
  }

  // Idempotency check in awardPoints
  if (norm.includes('SELECT id FROM rewards_ledger WHERE user_id = $1 AND transaction_type = $2 AND reference_id = $3')) {
    const found = mockState.ledger.find(
      (l) => l.user_id === params[0] && l.transaction_type === params[1] && l.reference_id === params[2]
    );
    return { rows: found ? [{ id: found.id }] : [] };
  }

  // Upsert rewards_accounts (awardPoints)
  if (norm.includes('INSERT INTO rewards_accounts')) {
    const [uid, pts] = params;
    const existing = mockState.accounts.get(uid) || { user_id: uid, points_balance: 0, lifetime_earned: 0, tier: 'BRONZE' };
    const nextBalance = existing.points_balance + pts;
    const nextLifetime = existing.lifetime_earned + pts;
    const nextTier = nextLifetime >= 10000 ? 'PLATINUM' : nextLifetime >= 3000 ? 'GOLD' : nextLifetime >= 500 ? 'SILVER' : 'BRONZE';
    const updated = { user_id: uid, points_balance: nextBalance, lifetime_earned: nextLifetime, tier: nextTier };
    mockState.accounts.set(uid, updated);
    return { rows: [updated] };
  }

  // Atomic deduction (redeemPointsInTx)
  if (norm.includes('UPDATE rewards_accounts SET points_balance = points_balance - $2')) {
    const [uid, reqPts] = params;
    const existing = mockState.accounts.get(uid);
    if (!existing || existing.points_balance < reqPts) {
      return { rowCount: 0, rows: [] };
    }
    existing.points_balance -= reqPts;
    return { rowCount: 1, rows: [{ points_balance: existing.points_balance }] };
  }

  // Insert rewards_ledger
  if (norm.includes('INSERT INTO rewards_ledger')) {
    const isLiteralRedeem = norm.includes("'REDEEM_ORDER'");
    const uid = params[0];
    const delta = params[1];
    const txType = isLiteralRedeem ? 'REDEEM_ORDER' : params[2];
    const refId = isLiteralRedeem ? params[2] : params[3];
    const balAfter = isLiteralRedeem ? params[3] : params[4];
    const entry = {
      id: `led-${mockState.ledger.length + 1}`,
      user_id: uid,
      points_change: delta,
      transaction_type: txType,
      reference_id: refId,
      balance_after: balAfter,
      created_at: new Date().toISOString(),
    };
    mockState.ledger.unshift(entry);
    return { rows: [entry] };
  }

  // b2b_purchase_orders insert
  if (norm.includes('INSERT INTO b2b_purchase_orders')) {
    const po = {
      id: `po-${mockState.purchaseOrders.length + 1}`,
      po_number: params[0],
      buyer_store_id: params[1],
      total_amount: norm.includes('payment_metadata') ? params[3] : params[2],
      points_redeemed: norm.includes('points_redeemed') ? params[params.length - 2] : 0,
      points_earned: norm.includes('points_earned') ? params[params.length - 1] : 0,
    };
    mockState.purchaseOrders.push(po);
    return { rows: [po] };
  }

  // seller_listings FOR UPDATE & deduct
  if (norm.includes('FROM seller_listings WHERE id = $1')) {
    return { rows: [{ id: params[0], title: 'Tea Pack', stock_qty: mockState.listingStock }] };
  }
  if (norm.includes('UPDATE seller_listings SET stock_qty = GREATEST(0, stock_qty - $1)')) {
    mockState.listingStock = Math.max(0, mockState.listingStock - params[0]);
    return { rowCount: 1 };
  }

  // credit_ledgers update
  if (norm.includes('UPDATE credit_ledgers SET utilized_amount = utilized_amount + $1')) {
    mockState.creditUtilized += Number(params[0]);
    return { rowCount: 1 };
  }

  // bulkOrderRestockCases store & product lookup
  if (norm.includes('SELECT id, store_name, pincode, address_line FROM stores WHERE id = $1')) {
    return { rows: [{ id: mockIds.BUYER_STORE_ID, store_name: 'Buyer Mart', pincode: '395007', address_line: 'Ring Road' }] };
  }
  if (norm.includes('FROM manage_manufacturer_products WHERE id = $1')) {
    return {
      rows: [{
        id: mockIds.MASTER_CAT_ID,
        brand_name: 'Tata',
        product_name: 'Salt 1kg',
        case_size: 10,
        distributor_price: 200,
        case_distributor_price: 2000,
        retail_price: 250,
        manufacturer_id: 1,
      }],
    };
  }
  if (norm.includes('FROM distributor_pincodes dp')) {
    return { rows: [{ distributor_id: 5, distributor_name: 'Surat Dist', lead_time_hours: 12 }] };
  }
  if (norm.includes('INSERT INTO manage_b_to_b_orders')) {
    const row = { id: 901, order_number: params[0], total_amount: params[3], final_amount: params[4] };
    mockState.bulkOrders.push(row);
    return { rows: [row] };
  }

  // POS order insert
  if (norm.includes('INSERT INTO orders')) {
    return { rows: [{ id: 'pos-ord-1', order_number: params[0], created_at: new Date().toISOString() }] };
  }
  if (norm.includes('INSERT INTO seller_orders')) {
    return { rows: [{ id: 'pos-so-1', subtotal: params[2] }] };
  }

  // B2B status lookup & update
  if (norm.includes('SELECT * FROM b2b_purchase_orders') && norm.includes('LIMIT 1')) {
    return {
      rows: [{
        id: 'b2b-1',
        po_number: 'PO-B2B-555',
        buyer_store_id: mockIds.BUYER_STORE_ID,
        supplier_store_id: mockIds.SUPPLIER_STORE_ID,
        status: 'IN_TRANSIT',
        total_amount: 1000,
      }],
    };
  }
  if (norm.includes('UPDATE b2b_purchase_orders SET status =')) {
    return { rows: [{ id: 'b2b-1', status: params[0], total_amount: 1000 }] };
  }

  return { rows: [] };
}

jest.mock('../../db', () => ({
  query: jest.fn(async (sql, params) => mockRunQuery(sql, params)),
  connect: jest.fn(async () => ({
    query: jest.fn(async (sql, params) => mockRunQuery(sql, params)),
    release: jest.fn(),
  })),
}));

const sellerRoutes = require('../../src/routes/seller');
const app = express();
app.use(express.json());
app.use('/api/v1/seller', sellerRoutes);

describe('Seller Reward Points API & Loyalty Flows', () => {
  beforeEach(() => {
    resetMockState(600, 800);
  });

  it('GET /points returns balance, lifetime earned, redeemed sum, tier, and ledger history from rewards tables', async () => {
    const res = await request(app)
      .get('/api/v1/seller/points')
      .set('Authorization', `Bearer ${buyerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      balance: 600,
      total_earned: 800,
      total_redeemed: 200,
      tier: 'SILVER',
    });
    expect(Array.isArray(res.body.data.history)).toBe(true);
    expect(res.body.data.history).toHaveLength(2);
  });

  it('POST /purchase-orders redeems points up to 50%, lowers order total & credit utilization, and awards 0 points on that order', async () => {
    const res = await request(app)
      .post('/api/v1/seller/purchase-orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [{ id: LISTING_ID, store_id: SUPPLIER_STORE_ID, name: 'Tea Pack', quantity: 10, price: 100 }],
        payment_terms: 'CREDIT_14D',
        payment_method: 'shop-credit',
        delivery_method: 'pickup',
        delivery_fee: 0,
        points_to_redeem: 300,
      });

    expect(res.status).toBe(201);
    expect(res.body.data[0].total_amount).toBe(700);
    expect(res.body.data[0].points_redeemed).toBe(300);
    expect(res.body.data[0].points_earned).toBe(0);
    expect(mockState.creditUtilized).toBe(700);
    expect(mockState.accounts.get(BUYER_USER_ID).points_balance).toBe(300);
    expect(mockState.ledger[0]).toMatchObject({
      points_change: -300,
      transaction_type: 'REDEEM_ORDER',
      balance_after: 300,
    });
  });

  it('POST /purchase-orders rejects redemption exceeding 50% of order value or available balance', async () => {
    // Order value = 400 -> 50% cap = 200, requesting 250 must fail cleanly
    const overCapRes = await request(app)
      .post('/api/v1/seller/purchase-orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [{ id: LISTING_ID, store_id: SUPPLIER_STORE_ID, name: 'Tea Pack', quantity: 4, price: 100 }],
        delivery_method: 'pickup',
        delivery_fee: 0,
        points_to_redeem: 250,
      });

    expect(overCapRes.status).toBe(400);
    expect(overCapRes.body.error).toMatch(/Maximum redeemable points/i);

    // Order value = 2000 (50% cap = 1000) -> requesting 700 > 600 balance must fail
    const overBalRes = await request(app)
      .post('/api/v1/seller/purchase-orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [{ id: LISTING_ID, store_id: SUPPLIER_STORE_ID, name: 'Tea Pack', quantity: 20, price: 100 }],
        delivery_method: 'pickup',
        delivery_fee: 0,
        points_to_redeem: 700,
      });

    expect(overBalRes.status).toBe(400);
    expect(overBalRes.body.error).toMatch(/Insufficient reward points/i);
    expect(mockState.accounts.get(BUYER_USER_ID).points_balance).toBe(600);
  });

  it('POST /purchase-orders earns credit points (1 pt / ₹100) when no points are redeemed', async () => {
    const res = await request(app)
      .post('/api/v1/seller/purchase-orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [{ id: LISTING_ID, store_id: SUPPLIER_STORE_ID, name: 'Tea Pack', quantity: 5, price: 100 }],
        payment_terms: 'CREDIT_14D',
        delivery_method: 'pickup',
        delivery_fee: 0,
        points_to_redeem: 0,
      });

    expect(res.status).toBe(201);
    expect(res.body.data[0].points_earned).toBe(5);
    expect(mockState.accounts.get(BUYER_USER_ID).points_balance).toBe(605);
  });

  it('POST /catalog/bulk-restock supports points redemption on final_amount and blocks simultaneous earn', async () => {
    const res = await request(app)
      .post('/api/v1/seller/catalog/bulk-restock')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [{ masterCatalogId: MASTER_CAT_ID, orderedCases: 1 }], // gross ₹2000
        paymentMethod: 'CASH',
        points_to_redeem: 500,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.gross_amount).toBe(2000);
    expect(res.body.data.points_redeemed).toBe(500);
    expect(res.body.data.total_amount).toBe(1500);
    expect(res.body.data.points_earned).toBe(0);
    expect(mockState.bulkOrders[0].final_amount).toBe(1500);
    expect(mockState.accounts.get(BUYER_USER_ID).points_balance).toBe(100);
  });

  it('POST /pos/sales and PATCH /b2b-orders/:id/status award EARN_POS and B2B sell EARN_ORDER points', async () => {
    const posRes = await request(app)
      .post('/api/v1/seller/pos/sales')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        cart: [{ id: LISTING_ID, name: 'Tea Pack', price: 100, qty: 3 }],
        paymentMethod: 'cash',
      });

    expect(posRes.status).toBe(201);
    expect(posRes.body.data.points_earned).toBe(3);
    expect(mockState.accounts.get(BUYER_USER_ID).points_balance).toBe(603);

    const b2bDelivRes = await request(app)
      .patch('/api/v1/seller/b2b-orders/b2b-1/status')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({ status: 'DELIVERED' });

    expect(b2bDelivRes.status).toBe(200);
    expect(mockState.accounts.get(SUPPLIER_USER_ID).points_balance).toBe(20); // ₹1000 * 2% = 20 pts
  });
});
