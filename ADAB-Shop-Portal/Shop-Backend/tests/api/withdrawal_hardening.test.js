const request = require('supertest');
const express = require('express');
const { signToken } = require('../../src/utils/jwt');

const MOCK_STORE_ID = '11111111-1111-1111-1111-111111111111';
const MOCK_SELLER_PROFILE_ID = 'sp-withdraw-1';
const MOCK_USER_ID = 'user-withdraw-1';

const mockState = {
  storeExists: true,
  bankAccount: {
    id: 'ba-1',
    seller_id: MOCK_SELLER_PROFILE_ID,
    bank_name: 'HDFC Bank',
    account_number: '50200012345678',
    ifsc_code: 'HDFC0001234',
    is_verified: true,
  },
  sellerOrders: [],
  returns: [],
  settlements: [],
  settlementItems: [],
  forceUniqueViolation: false,
  lockQueue: Promise.resolve(),
};

function resetState() {
  mockState.storeExists = true;
  mockState.bankAccount = {
    id: 'ba-1',
    seller_id: MOCK_SELLER_PROFILE_ID,
    bank_name: 'HDFC Bank',
    account_number: '50200012345678',
    ifsc_code: 'HDFC0001234',
    is_verified: true,
  };
  mockState.sellerOrders = [];
  mockState.returns = [];
  mockState.settlements = [];
  mockState.settlementItems = [];
  mockState.forceUniqueViolation = false;
  mockState.lockQueue = Promise.resolve();
}

function mockGetEligibleOrders(storeId) {
  const settledOrderIds = new Set(mockState.settlementItems.map((si) => si.seller_order_id));
  return mockState.sellerOrders
    .filter((so) => so.store_id === storeId && so.status === 'DELIVERED')
    .filter((so) => !settledOrderIds.has(so.id))
    .filter((so) => !mockState.returns.some(
      (r) => r.seller_order_id === so.id && ['REQUESTED', 'PICKUP_SCHEDULED', 'IN_TRANSIT'].includes(r.status)
    ))
    .map((so) => {
      const refundedAmount = mockState.returns
        .filter((r) => r.seller_order_id === so.id && ['APPROVED', 'ITEM_PICKED', 'COMPLETED'].includes(r.status))
        .reduce((sum, r) => sum + Math.max(0, Number(r.refund_amount || 0)), 0);
      return {
        seller_order_id: so.id,
        subtotal: Math.max(0, Number(so.subtotal || 0)),
        commission_fee: Math.max(0, Number(so.commission_fee || 0)),
        seller_payout_amount: Math.max(0, Number(so.seller_payout_amount || 0)),
        refunded_amount: refundedAmount,
      };
    });
}

async function mockRunQuery(sql, params = []) {
  const norm = sql.replace(/\s+/g, ' ').trim();

  // requireSellerAuth & resolveSellerStoreId
  if (norm.includes('FROM users u') && norm.includes('seller_profiles sp')) {
    return {
      rows: [{
        id: MOCK_USER_ID,
        user_id: MOCK_USER_ID,
        email: 'withdraw@adab.com',
        phone: '9876543210',
        status: 'ACTIVE',
        user_status: 'ACTIVE',
        user_type: 'SELLER',
        seller_profile_id: MOCK_SELLER_PROFILE_ID,
        store_id: MOCK_STORE_ID,
      }],
    };
  }
  if (norm.includes('FROM stores s') && norm.includes('seller_profiles sp') && !norm.includes('FOR UPDATE')) {
    return { rows: [{ id: MOCK_STORE_ID }] };
  }

  // getFinanceSummary queries
  if (norm.includes('unsettled_payout_balance FROM seller_orders so')) {
    const active = mockState.sellerOrders.filter((so) => so.store_id === params[0] && so.status !== 'CANCELLED');
    const eligible = mockGetEligibleOrders(params[0]).filter((o) => Math.max(0, o.seller_payout_amount - o.refunded_amount) > 0);
    return {
      rows: [{
        total_orders: active.length,
        gross_sales: active.reduce((s, o) => s + Number(o.subtotal || 0), 0),
        total_commission: active.reduce((s, o) => s + Number(o.commission_fee || 0), 0),
        net_earnings: active.reduce((s, o) => s + Number(o.seller_payout_amount || 0), 0),
        unsettled_orders_count: eligible.length,
        unsettled_payout_balance: eligible.reduce((s, o) => s + Math.max(0, o.seller_payout_amount - o.refunded_amount), 0),
      }],
    };
  }
  if (norm.includes('total_refunded FROM returns r')) {
    const approved = mockState.returns.filter((r) => ['APPROVED', 'ITEM_PICKED', 'COMPLETED'].includes(r.status));
    return {
      rows: [{
        refunded_count: approved.length,
        total_refunded: approved.reduce((sum, r) => sum + Math.max(0, Number(r.refund_amount || 0)), 0),
      }],
    };
  }
  if (norm.includes('FROM settlements') && norm.includes('store_id = $1::uuid')) {
    const storeSettlements = mockState.settlements.filter((s) => s.store_id === params[0]);
    return {
      rows: [{
        settlements_count: storeSettlements.length,
        settled_amount: storeSettlements
          .filter((s) => ['PROCESSED', 'PAID'].includes(s.status))
          .reduce((sum, s) => sum + Number(s.net_payable || 0), 0),
        pending_settlement_amount: 0,
      }],
    };
  }

  return { rows: [] };
}

jest.mock('../../db', () => ({
  query: jest.fn((sql, params) => mockRunQuery(sql, params)),
  connect: jest.fn(async () => {
    let releaseLock = null;
    const txSettlements = [];
    const txSettlementItems = [];

    return {
      query: jest.fn(async (sql, params = []) => {
        const norm = sql.replace(/\s+/g, ' ').trim();
        if (norm === 'BEGIN') return { rows: [] };
        if (norm === 'COMMIT') {
          mockState.settlements.push(...txSettlements);
          mockState.settlementItems.push(...txSettlementItems);
          if (releaseLock) {
            releaseLock();
            releaseLock = null;
          }
          return { rows: [] };
        }
        if (norm === 'ROLLBACK') {
          txSettlements.length = 0;
          txSettlementItems.length = 0;
          if (releaseLock) {
            releaseLock();
            releaseLock = null;
          }
          return { rows: [] };
        }
        if (norm.includes('FROM stores s') && norm.includes('FOR UPDATE')) {
          const prev = mockState.lockQueue;
          let unlocked;
          mockState.lockQueue = new Promise((resolve) => { unlocked = resolve; });
          await prev;
          releaseLock = unlocked;
          if (!mockState.storeExists) return { rows: [] };
          return { rows: [{ id: MOCK_STORE_ID, seller_id: MOCK_SELLER_PROFILE_ID }] };
        }
        if (norm.includes('FROM seller_bank_accounts')) {
          return { rows: mockState.bankAccount ? [mockState.bankAccount] : [] };
        }
        if (norm.includes('FOR UPDATE OF so')) {
          await new Promise((r) => setTimeout(r, 10));
          return { rows: mockGetEligibleOrders(params[0]) };
        }
        if (norm.startsWith('INSERT INTO settlements')) {
          const [storeId, cycle, totalSales, totalCommission, netPayable] = params;
          const row = {
            id: `stl-${mockState.settlements.length + txSettlements.length + 1}`,
            store_id: storeId,
            settlement_cycle: cycle,
            total_sales: totalSales,
            total_commission: totalCommission,
            total_tax_deducted: 0,
            net_payable: netPayable,
            status: 'PAID',
            settled_at: new Date().toISOString(),
          };
          txSettlements.push(row);
          return { rows: [row] };
        }
        if (norm.startsWith('INSERT INTO settlement_items')) {
          const [settlementId, sellerOrderId, amount] = params;
          const alreadyExists = mockState.settlementItems.some((si) => si.seller_order_id === sellerOrderId)
            || txSettlementItems.some((si) => si.seller_order_id === sellerOrderId);
          if (mockState.forceUniqueViolation || alreadyExists) {
            const err = new Error('duplicate key value violates unique constraint "uniq_settlement_items_seller_order_id"');
            err.code = '23505';
            throw err;
          }
          txSettlementItems.push({
            id: `si-${mockState.settlementItems.length + txSettlementItems.length + 1}`,
            settlement_id: settlementId,
            seller_order_id: sellerOrderId,
            amount,
          });
          return { rows: [] };
        }
        return mockRunQuery(sql, params);
      }),
      release: jest.fn(() => {
        if (releaseLock) {
          releaseLock();
          releaseLock = null;
        }
      }),
    };
  }),
}));

const sellerRoutes = require('../../src/routes/seller');
const app = express();
app.use(express.json());
app.use('/api/v1/seller', sellerRoutes);

const token = signToken({ userId: MOCK_USER_ID, storeId: MOCK_STORE_ID, user_type: 'SELLER' });
const authHeaders = { Authorization: `Bearer ${token}` };

describe('Fix 3 — Withdrawal Settlement Balance & Locking Hardening', () => {
  beforeEach(() => {
    resetState();
    jest.clearAllMocks();
  });

  it('requires a linked bank account in seller_bank_accounts before permitting withdrawal (422)', async () => {
    mockState.bankAccount = null;
    mockState.sellerOrders.push({
      id: 'so-del-1',
      store_id: MOCK_STORE_ID,
      status: 'DELIVERED',
      subtotal: 500,
      commission_fee: 25,
      seller_payout_amount: 475,
    });

    const res = await request(app)
      .post('/api/v1/seller/finance/withdraw')
      .set(authHeaders)
      .send({});

    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/linked bank account/i);
    expect(mockState.settlements).toHaveLength(0);
  });

  it('excludes undelivered orders and orders with open returns from both getFinanceSummary balance and withdraw', async () => {
    mockState.sellerOrders.push(
      { id: 'so-new', store_id: MOCK_STORE_ID, status: 'NEW', subtotal: 400, commission_fee: 20, seller_payout_amount: 380 },
      { id: 'so-packed', store_id: MOCK_STORE_ID, status: 'PACKED', subtotal: 300, commission_fee: 15, seller_payout_amount: 285 },
      { id: 'so-open-ret', store_id: MOCK_STORE_ID, status: 'DELIVERED', subtotal: 600, commission_fee: 30, seller_payout_amount: 570 },
    );
    mockState.returns.push({
      id: 'ret-open-1',
      seller_order_id: 'so-open-ret',
      status: 'REQUESTED',
      refund_amount: 200,
    });

    const summaryBefore = await request(app)
      .get('/api/v1/seller/finance/summary')
      .set(authHeaders);

    expect(summaryBefore.status).toBe(200);
    expect(summaryBefore.body.data.balance).toBe(0);
    expect(summaryBefore.body.data.unsettled_orders_count).toBe(0);
    expect(summaryBefore.body.data.gross_sales).toBe(1300);

    const withdrawBlocked = await request(app)
      .post('/api/v1/seller/finance/withdraw')
      .set(authHeaders)
      .send({});

    expect(withdrawBlocked.status).toBe(422);
    expect(withdrawBlocked.body.error).toMatch(/No unsettled delivered order earnings/i);

    mockState.returns[0].status = 'REJECTED';

    const summaryReady = await request(app)
      .get('/api/v1/seller/finance/summary')
      .set(authHeaders);
    expect(summaryReady.body.data.balance).toBe(570);
    expect(summaryReady.body.data.unsettled_orders_count).toBe(1);

    const withdrawOk = await request(app)
      .post('/api/v1/seller/finance/withdraw')
      .set(authHeaders)
      .send({});

    expect(withdrawOk.status).toBe(200);
    expect(withdrawOk.body.data.net_payable).toBe(570);
    expect(withdrawOk.body.data.items_count).toBe(1);
    expect(withdrawOk.body.data.settlement_cycle).toMatch(/^STL-\d{8}-[0-9A-F]{6}$/);
  });

  it('clamps corrupted negative refunds and rejects fully-refunded zero-payout orders', async () => {
    mockState.sellerOrders.push({
      id: 'so-neg',
      store_id: MOCK_STORE_ID,
      status: 'DELIVERED',
      subtotal: 500,
      commission_fee: 25,
      seller_payout_amount: 475,
    });
    mockState.returns.push({
      id: 'ret-bad',
      seller_order_id: 'so-neg',
      status: 'COMPLETED',
      refund_amount: -200,
    });

    const res = await request(app)
      .post('/api/v1/seller/finance/withdraw')
      .set(authHeaders)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data.net_payable).toBe(475);

    mockState.sellerOrders.push({
      id: 'so-full-refund',
      store_id: MOCK_STORE_ID,
      status: 'DELIVERED',
      subtotal: 300,
      commission_fee: 15,
      seller_payout_amount: 285,
    });
    mockState.returns.push({
      id: 'ret-full',
      seller_order_id: 'so-full-refund',
      status: 'COMPLETED',
      refund_amount: 285,
    });

    const zeroRes = await request(app)
      .post('/api/v1/seller/finance/withdraw')
      .set(authHeaders)
      .send({});

    expect(zeroRes.status).toBe(422);
  });

  it('serializes concurrent withdrawal requests via the store lock so only one succeeds (no double payout)', async () => {
    mockState.sellerOrders.push({
      id: 'so-race-1',
      store_id: MOCK_STORE_ID,
      status: 'DELIVERED',
      subtotal: 1000,
      commission_fee: 50,
      seller_payout_amount: 950,
    });

    const [res1, res2] = await Promise.all([
      request(app).post('/api/v1/seller/finance/withdraw').set(authHeaders).send({}),
      request(app).post('/api/v1/seller/finance/withdraw').set(authHeaders).send({}),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 422]);
    expect(mockState.settlements).toHaveLength(1);
    expect(mockState.settlementItems).toHaveLength(1);
    expect(Number(mockState.settlements[0].net_payable)).toBe(950);
  });

  it('maps database unique constraint violation (23505) on settlement_items cleanly to 409 Conflict', async () => {
    mockState.sellerOrders.push({
      id: 'so-dup-1',
      store_id: MOCK_STORE_ID,
      status: 'DELIVERED',
      subtotal: 200,
      commission_fee: 10,
      seller_payout_amount: 190,
    });
    mockState.forceUniqueViolation = true;

    const res = await request(app)
      .post('/api/v1/seller/finance/withdraw')
      .set(authHeaders)
      .send({});

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already settled/i);
    expect(mockState.settlements).toHaveLength(0);
  });
});
