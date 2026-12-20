const Razorpay = require('razorpay');
const crypto = require('crypto');

let razorpayInstance = null;

function getRazorpayInstance() {
  if (razorpayInstance) return razorpayInstance;
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured in .env');
  }
  razorpayInstance = new Razorpay({
    key_id: keyId,
    key_secret: keySecret
  });
  return razorpayInstance;
}

/**
 * Create a Razorpay order on Razorpay servers.
 * @param {object} params
 * @param {number} params.amountRupees
 * @param {string} [params.currency='INR']
 * @param {string} params.receipt
 * @param {object} [params.notes={}]
 */
async function createRazorpayOrder({ amountRupees, currency = 'INR', receipt, notes = {} }) {
  const rzp = getRazorpayInstance();
  const amountPaise = Math.round(Number(amountRupees) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise < 100) {
    const err = new Error('Minimum Razorpay payment amount is ₹1.00 (100 paise)');
    err.statusCode = 400;
    throw err;
  }

  const order = await rzp.orders.create({
    amount: amountPaise,
    currency,
    receipt: String(receipt || `rcpt_${Date.now()}`).slice(0, 40),
    notes
  });

  return {
    order,
    amountPaise,
    keyId: process.env.RAZORPAY_KEY_ID
  };
}

/**
 * Verify Razorpay Checkout payment signature using HMAC-SHA256.
 */
function verifyRazorpaySignature({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) {
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return false;
  }
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Verify Razorpay Webhook signature using RAZORPAY_WEBHOOK_SECRET.
 */
function verifyWebhookSignature(rawBody, signature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature || !rawBody) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Fetch payment details from Razorpay API (method, vpa, card, status, etc.).
 */
async function fetchPaymentDetails(paymentId) {
  try {
    const rzp = getRazorpayInstance();
    return await rzp.payments.fetch(paymentId);
  } catch (err) {
    console.warn('Could not fetch Razorpay payment details:', err.message);
    return null;
  }
}

/**
 * Ensure shared Razorpay tracking tables exist in PostgreSQL.
 * Compatible with adab_b2b_standalone (005_add_razorpay_tables.sql) + Shop Portal UUIDs.
 */
async function ensureRazorpayTables(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shop_razorpay_transactions (
      id SERIAL PRIMARY KEY,
      seller_id UUID NOT NULL,
      store_id UUID,
      context_type VARCHAR(40) NOT NULL, -- 'PURCHASE_CART' | 'POS_BILL' | 'CATALOG_RESTOCK' | 'CREDIT_REPAYMENT'
      razorpay_order_id VARCHAR(100) UNIQUE NOT NULL,
      razorpay_payment_id VARCHAR(100),
      razorpay_signature VARCHAR(255),
      amount_paise BIGINT NOT NULL,
      amount_rupees NUMERIC(12,2) NOT NULL,
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      status VARCHAR(30) NOT NULL DEFAULT 'CREATED', -- 'CREATED' | 'CAPTURED' | 'FAILED' | 'REFUNDED'
      payment_method VARCHAR(50),
      signature_verified BOOLEAN DEFAULT FALSE,
      webhook_verified BOOLEAN DEFAULT FALSE,
      reference_ids JSONB DEFAULT '[]'::jsonb,
      metadata JSONB DEFAULT '{}'::jsonb,
      failure_reason TEXT,
      idempotency_key VARCHAR(120),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      captured_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_shop_rzp_seller ON shop_razorpay_transactions(seller_id);
    CREATE INDEX IF NOT EXISTS idx_shop_rzp_order ON shop_razorpay_transactions(razorpay_order_id);
    CREATE INDEX IF NOT EXISTS idx_shop_rzp_payment ON shop_razorpay_transactions(razorpay_payment_id);
  `);
}

/**
 * Link created order/sale IDs to a Razorpay transaction record.
 */
async function linkRazorpayTransaction(dbClient, { razorpay_order_id, referenceIds = [], metadata = {} }) {
  if (!razorpay_order_id) return;
  try {
    await dbClient.query(
      `UPDATE shop_razorpay_transactions
       SET reference_ids = $1::jsonb,
           metadata = COALESCE(metadata, '{}'::jsonb) || $2::jsonb,
           updated_at = NOW()
       WHERE razorpay_order_id = $3`,
      [JSON.stringify(referenceIds), JSON.stringify(metadata), razorpay_order_id]
    );
  } catch (err) {
    console.warn('linkRazorpayTransaction warning:', err.message);
  }
}

module.exports = {
  getRazorpayInstance,
  createRazorpayOrder,
  verifyRazorpaySignature,
  verifyWebhookSignature,
  fetchPaymentDetails,
  ensureRazorpayTables,
  linkRazorpayTransaction
};
