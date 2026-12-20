const express = require('express');
const router = express.Router();
const pool = require('../../db');
const { requireSellerAuth } = require('../middlewares/auth');
const {
  createRazorpayOrder,
  verifyRazorpaySignature,
  verifyWebhookSignature,
  fetchPaymentDetails,
  ensureRazorpayTables
} = require('../services/razorpayService');

// Ensure table exists on first load
ensureRazorpayTables(pool).catch((err) => {
  console.warn('Razorpay table init warning:', err.message);
});

/**
 * Public Razorpay Webhook Endpoint
 * Mounted at /api/v1/seller/payments/razorpay/webhook
 */
router.post('/razorpay/webhook', async (req, res) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = typeof req.rawBody === 'string'
      ? req.rawBody
      : JSON.stringify(req.body);

    if (!verifyWebhookSignature(rawBody, signature)) {
      return res.status(400).json({ success: false, error: 'Invalid webhook signature' });
    }

    const event = req.body;
    const eventType = event?.event;
    const paymentEntity = event?.payload?.payment?.entity;
    const rzpOrderId = paymentEntity?.order_id;
    const rzpPaymentId = paymentEntity?.id;

    if (eventType === 'payment.captured' && rzpOrderId) {
      await pool.query(
        `UPDATE shop_razorpay_transactions
         SET status = 'CAPTURED',
             razorpay_payment_id = COALESCE(razorpay_payment_id, $1),
             payment_method = COALESCE(payment_method, $2),
             webhook_verified = true,
             captured_at = COALESCE(captured_at, NOW()),
             updated_at = NOW()
         WHERE razorpay_order_id = $3`,
        [rzpPaymentId, paymentEntity?.method || null, rzpOrderId]
      );

      // Sync shared B2B razorpay_checkouts if present
      await pool.query(
        `UPDATE razorpay_checkouts
         SET status = 'CAPTURED',
             razorpay_payment_id = COALESCE(razorpay_payment_id, $1),
             webhook_verified = true,
             captured_at = COALESCE(captured_at, NOW()),
             updated_at = NOW()
         WHERE razorpay_order_id = $2`,
        [rzpPaymentId, rzpOrderId]
      ).catch(() => {});
    } else if (eventType === 'payment.failed' && rzpOrderId) {
      await pool.query(
        `UPDATE shop_razorpay_transactions
         SET status = 'FAILED',
             failure_reason = COALESCE(failure_reason, $1),
             updated_at = NOW()
         WHERE razorpay_order_id = $2 AND status <> 'CAPTURED'`,
        [paymentEntity?.error_description || 'Payment failed', rzpOrderId]
      );
    }

    return res.json({ success: true, received: true });
  } catch (err) {
    console.error('Razorpay webhook error:', err);
    return res.status(500).json({ success: false, error: 'Webhook processing failed' });
  }
});

// All routes below require Seller authentication
router.use(requireSellerAuth);

/**
 * POST /api/v1/seller/payments/razorpay/create-order
 * Creates a Razorpay order and records it in shop_razorpay_transactions.
 */
router.post('/razorpay/create-order', async (req, res) => {
  try {
    await ensureRazorpayTables(pool);
    const sellerId = req.sellerContext?.userId || req.seller?.id || req.user?.id;
    const storeId = req.sellerContext?.storeId || req.seller?.store_id || req.user?.store_id || null;
    const {
      amount,
      context_type = 'PURCHASE_CART',
      currency = 'INR',
      receipt,
      notes = {},
      idempotency_key = null,
      metadata = {}
    } = req.body || {};

    const amountRupees = Number(amount);
    if (!Number.isFinite(amountRupees) || amountRupees <= 0) {
      return res.status(400).json({ success: false, error: 'Valid positive amount is required' });
    }

    const { order, amountPaise, keyId } = await createRazorpayOrder({
      amountRupees,
      currency,
      receipt: receipt || `adab_${context_type.toLowerCase()}_${Date.now()}`,
      notes: {
        ...notes,
        seller_id: String(sellerId),
        context_type
      }
    });

    const insertRes = await pool.query(
      `INSERT INTO shop_razorpay_transactions (
        seller_id, store_id, context_type, razorpay_order_id,
        amount_paise, amount_rupees, currency, status,
        metadata, idempotency_key
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'CREATED', $8::jsonb, $9)
      RETURNING id, razorpay_order_id, amount_paise, amount_rupees, currency, status`,
      [
        sellerId,
        storeId,
        context_type,
        order.id,
        amountPaise,
        amountRupees.toFixed(2),
        currency,
        JSON.stringify(metadata || {}),
        idempotency_key
      ]
    );

    return res.status(201).json({
      success: true,
      data: {
        key_id: keyId,
        order_id: order.id,
        amount: order.amount,
        amount_rupees: amountRupees,
        currency: order.currency,
        transaction: insertRes.rows[0]
      }
    });
  } catch (err) {
    console.error('Razorpay create-order error:', err);
    return res.status(err.statusCode || 500).json({
      success: false,
      error: err.message || 'Failed to create Razorpay order'
    });
  }
});

/**
 * POST /api/v1/seller/payments/razorpay/verify
 * Verifies Razorpay signature and marks transaction CAPTURED.
 */
router.post('/razorpay/verify', async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        error: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required'
      });
    }

    const isValid = verifyRazorpaySignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    });

    if (!isValid) {
      await pool.query(
        `UPDATE shop_razorpay_transactions
         SET status = 'FAILED',
             failure_reason = 'Signature verification failed',
             updated_at = NOW()
         WHERE razorpay_order_id = $1`,
        [razorpay_order_id]
      );
      return res.status(400).json({ success: false, error: 'Invalid Razorpay payment signature' });
    }

    const paymentInfo = await fetchPaymentDetails(razorpay_payment_id);
    const method = paymentInfo?.method || null;

    const updateRes = await pool.query(
      `UPDATE shop_razorpay_transactions
       SET status = 'CAPTURED',
           razorpay_payment_id = $1,
           razorpay_signature = $2,
           payment_method = COALESCE($3, payment_method),
           signature_verified = true,
           captured_at = NOW(),
           updated_at = NOW()
       WHERE razorpay_order_id = $4
       RETURNING *`,
      [razorpay_payment_id, razorpay_signature, method, razorpay_order_id]
    );

    return res.json({
      success: true,
      data: {
        verified: true,
        razorpay_order_id,
        razorpay_payment_id,
        payment_method: method,
        transaction: updateRes.rows[0] || null
      }
    });
  } catch (err) {
    console.error('Razorpay verify error:', err);
    return res.status(500).json({ success: false, error: 'Payment verification failed' });
  }
});

/**
 * POST /api/v1/seller/payments/razorpay/failure
 * Records a failed or cancelled Razorpay payment attempt.
 */
router.post('/razorpay/failure', async (req, res) => {
  try {
    const { razorpay_order_id, reason, error_code, error_description } = req.body || {};
    if (!razorpay_order_id) {
      return res.status(400).json({ success: false, error: 'razorpay_order_id is required' });
    }

    await pool.query(
      `UPDATE shop_razorpay_transactions
       SET status = 'FAILED',
           failure_reason = $1,
           metadata = metadata || $2::jsonb,
           updated_at = NOW()
       WHERE razorpay_order_id = $3 AND status <> 'CAPTURED'`,
      [
        error_description || reason || 'Payment failed or cancelled',
        JSON.stringify({ error_code: error_code || null }),
        razorpay_order_id
      ]
    );

    return res.json({ success: true });
  } catch (err) {
    console.error('Razorpay failure log error:', err);
    return res.status(500).json({ success: false, error: 'Failed to log payment failure' });
  }
});

/**
 * GET /api/v1/seller/payments/razorpay/transactions
 * Fetch seller's Razorpay transaction history.
 */
router.get('/razorpay/transactions', async (req, res) => {
  try {
    await ensureRazorpayTables(pool);
    const sellerId = req.sellerContext?.userId || req.seller?.id || req.user?.id;
    const result = await pool.query(
      `SELECT id, context_type, razorpay_order_id, razorpay_payment_id,
              amount_rupees, currency, status, payment_method,
              signature_verified, webhook_verified, reference_ids,
              created_at, captured_at
       FROM shop_razorpay_transactions
       WHERE seller_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [sellerId]
    );
    return res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Fetch Razorpay transactions error:', err);
    return res.status(500).json({ success: false, error: 'Failed to fetch transactions' });
  }
});

module.exports = router;
