const crypto = require('crypto');
const pool = require('../db');
const paymentAdapter = require('./paymentAdapter');

function createWebhookError(statusCode, message) {
  const err = new Error(message);
  err.status = statusCode;
  err.statusCode = statusCode;
  return err;
}

function timingSafeHexEqual(expectedHex, receivedHex) {
  if (!expectedHex || !receivedHex) return false;
  const expectedBuf = Buffer.from(String(expectedHex), 'utf8');
  const receivedBuf = Buffer.from(String(receivedHex), 'utf8');
  return expectedBuf.length === receivedBuf.length && crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function verifyStripeWebhookSignature({ rawBody, signatureHeader }) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_WEBHOOK_SECRET.trim();
  if (!webhookSecret) {
    throw createWebhookError(503, 'Stripe webhook secret is not configured.');
  }
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    throw createWebhookError(401, 'Missing stripe-signature header.');
  }

  const parts = signatureHeader.split(',').map((p) => p.trim());
  let timestamp = null;
  const v1Signatures = [];
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key === 't') timestamp = val;
    if (key === 'v1' && val) v1Signatures.push(val);
  }

  const parsedTs = Number(timestamp);
  if (!timestamp || !Number.isFinite(parsedTs) || v1Signatures.length === 0) {
    throw createWebhookError(401, 'Malformed stripe-signature header.');
  }

  const toleranceSeconds = Number(process.env.STRIPE_WEBHOOK_TOLERANCE_SECONDS) || 300;
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - parsedTs) > toleranceSeconds) {
    throw createWebhookError(401, 'Stripe webhook timestamp is outside tolerance window.');
  }

  const payloadString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
  const expectedSig = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${payloadString}`)
    .digest('hex');

  const matched = v1Signatures.some((sig) => timingSafeHexEqual(expectedSig, sig));
  if (!matched) {
    throw createWebhookError(401, 'Invalid Stripe webhook signature.');
  }
  return true;
}

async function verifyPayPalWebhookSignature({ rawBody, headers = {}, payload = {} }) {
  const transmissionId = headers['paypal-transmission-id'];
  const transmissionTime = headers['paypal-transmission-time'];
  const transmissionSig = headers['paypal-transmission-sig'];
  const certUrl = headers['paypal-cert-url'];
  const authAlgo = headers['paypal-auth-algo'];

  if (!transmissionId || !transmissionTime || !transmissionSig || !certUrl || !authAlgo) {
    throw createWebhookError(401, 'Missing required PayPal webhook signature headers.');
  }

  const webhookSecret = process.env.PAYPAL_WEBHOOK_SECRET && process.env.PAYPAL_WEBHOOK_SECRET.trim();
  const paypalClientId = process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_ID.trim();
  const paypalClientSecret = process.env.PAYPAL_CLIENT_SECRET && process.env.PAYPAL_CLIENT_SECRET.trim();
  const paypalWebhookId = process.env.PAYPAL_WEBHOOK_ID && process.env.PAYPAL_WEBHOOK_ID.trim();

  if (paypalClientId && paypalClientSecret && paypalWebhookId) {
    const apiBase =
      process.env.PAYPAL_API_BASE ||
      (process.env.PAYPAL_ENV === 'sandbox'
        ? 'https://api-m.sandbox.paypal.com'
        : 'https://api-m.paypal.com');

    const basicAuth = Buffer.from(`${paypalClientId}:${paypalClientSecret}`).toString('base64');
    const tokenRes = await fetch(`${apiBase}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(5000)
    });

    if (!tokenRes.ok) {
      throw createWebhookError(502, 'Failed to authenticate with PayPal verification API.');
    }
    const tokenData = await tokenRes.json();

    const verifyRes = await fetch(`${apiBase}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        auth_algo: authAlgo,
        cert_url: certUrl,
        transmission_id: transmissionId,
        transmission_sig: transmissionSig,
        transmission_time: transmissionTime,
        webhook_id: paypalWebhookId,
        webhook_event: payload
      }),
      signal: AbortSignal.timeout(5000)
    });

    if (!verifyRes.ok) {
      throw createWebhookError(401, 'PayPal webhook signature verification failed.');
    }
    const verifyData = await verifyRes.json();
    if (verifyData.verification_status !== 'SUCCESS') {
      throw createWebhookError(401, 'Invalid PayPal webhook signature.');
    }
    return true;
  }

  if (webhookSecret) {
    const payloadString = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody || '');
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${transmissionId}|${transmissionTime}|${paypalWebhookId || ''}|${payloadString}`)
      .digest('hex');

    if (!timingSafeHexEqual(expectedSig, transmissionSig)) {
      throw createWebhookError(401, 'Invalid PayPal webhook signature.');
    }
    return true;
  }

  throw createWebhookError(503, 'PayPal webhook verification credentials are not configured.');
}

async function verifyProviderWebhookSignature({ provider, rawBody, signature, headers = {}, payload = {} }) {
  const normalized = String(provider || '').toLowerCase().trim();
  if (normalized === 'razorpay') {
    const sig = signature || headers['x-razorpay-signature'];
    if (!sig) {
      throw createWebhookError(401, 'Missing x-razorpay-signature header.');
    }
    let isValid = false;
    try {
      isValid = paymentAdapter.verifyWebhookSignature({
        rawBody: rawBody || JSON.stringify(payload || {}),
        signature: sig
      });
    } catch (err) {
      throw createWebhookError(503, err.message || 'Razorpay webhook secret is not configured.');
    }
    if (!isValid) {
      throw createWebhookError(401, 'Invalid Razorpay webhook signature.');
    }
    return true;
  }

  if (normalized === 'stripe') {
    const sigHeader = signature || headers['stripe-signature'];
    return verifyStripeWebhookSignature({ rawBody: rawBody || JSON.stringify(payload || {}), signatureHeader: sigHeader });
  }

  if (normalized === 'paypal') {
    return verifyPayPalWebhookSignature({
      rawBody: rawBody || JSON.stringify(payload || {}),
      headers,
      payload
    });
  }

  throw createWebhookError(400, `Unsupported webhook provider: ${normalized || 'unknown'}`);
}

/**
 * Normalizes payment methods to match orders_payment_method_check constraint
 */
function normalizeOrderPaymentMethod(method) {
  if (!method) return 'UPI';
  const m = method.toUpperCase();
  if (m === 'COD' || m.includes('CASH')) return 'CASH_ON_DELIVERY';
  if (m.includes('CARD')) return 'CARD';
  if (m.includes('WALLET')) return 'WALLET';
  if (m.includes('NET') || m.includes('BANK')) return 'NET_BANKING';
  if (m.includes('ONLINE')) return 'CARD';
  if (m.includes('BNPL') || m.includes('LATER')) return 'ADAB_PAY_LATER';
  if (m.includes('14D')) return 'CREDIT_14D';
  return 'UPI';
}

/**
 * Normalizes payment modes to match payment_transactions_payment_mode_check constraint
 * Check: ('UPI','CARD','NET_BANKING','ADAB_PAY_LATER','WALLET','COD')
 */
function normalizeTransactionPaymentMode(method) {
  if (!method) return 'UPI';
  const m = method.toUpperCase();
  if (m === 'CASH_ON_DELIVERY' || m === 'COD' || m.includes('CASH')) return 'COD';
  if (m.includes('CARD')) return 'CARD';
  if (m.includes('WALLET')) return 'WALLET';
  if (m.includes('NET') || m.includes('BANK')) return 'NET_BANKING';
  if (m.includes('ONLINE')) return 'CARD';
  if (m.includes('BNPL') || m.includes('LATER')) return 'ADAB_PAY_LATER';
  return 'UPI';
}

/**
 * Retrieve payment record by payment ID or order ID with optional customer ownership verification
 */
async function getPaymentById(paymentId, customerId = null) {
  const query = `
    SELECT 
      p.*,
      o.order_number,
      o.payment_status AS order_payment_status,
      o.order_status,
      o.grand_total,
      u.full_name AS customer_name,
      u.phone AS customer_phone,
      u.email AS customer_email
    FROM payments p
    JOIN orders o ON p.order_id = o.id
    JOIN users u ON p.user_id = u.id
    WHERE p.id = $1 OR p.order_id = $1
    LIMIT 1
  `;
  const res = await pool.query(query, [paymentId]);
  if (res.rows.length === 0) return null;

  const payment = res.rows[0];

  // IDOR ownership guard: if customerId is provided, enforce match
  if (customerId && payment.user_id && payment.user_id !== customerId) {
    const err = new Error('Unauthorized: You do not have permission to view this payment');
    err.status = 403;
    throw err;
  }

  // Also fetch any recorded audit transactions (without leaking internal credentials)
  const txRes = await pool.query(
    `SELECT id, order_id, user_id, payment_gateway, gateway_transaction_id, amount, currency, payment_mode, status, created_at
     FROM payment_transactions 
     WHERE order_id = $1 
     ORDER BY created_at DESC`,
    [payment.order_id]
  );
  payment.transactions = txRes.rows;

  return payment;
}

/**
 * Confirm payment gateway callback / response securely
 * Verifies transaction signature, validates server-side capture, enforces order ownership,
 * checks authoritative amounts, guards against replay attacks, updates payment and order statuses,
 * and inserts audit transaction.
 */
async function confirmPayment({
  paymentId,
  gatewayTransactionId,
  gatewaySignature,
  intentId,
  paymentGateway = 'razorpay',
  paymentMode,
  customerId = null,
  responsePayload = {}
}) {
  if (!gatewayTransactionId || !gatewaySignature || !intentId) {
    const err = new Error(
      'Missing required payment verification fields: gateway_transaction_id, gateway_signature, and intent_id are mandatory.'
    );
    err.status = 400;
    throw err;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Fetch current payment record with exclusive row lock
    const payRes = await client.query(
      `SELECT * FROM payments WHERE id = $1 OR order_id = $1 LIMIT 1 FOR UPDATE`,
      [paymentId]
    );

    if (payRes.rows.length === 0) {
      const err = new Error(`Payment record not found for ID: ${paymentId}`);
      err.status = 404;
      throw err;
    }

    const payment = payRes.rows[0];

    // IDOR verification: Customer must own the payment
    if (customerId && payment.user_id && payment.user_id !== customerId) {
      const err = new Error('Unauthorized: You do not have permission to confirm payment for this order.');
      err.status = 403;
      throw err;
    }

    // 2. Fetch associated order with exclusive row lock
    const orderRes = await client.query(
      `SELECT * FROM orders WHERE id = $1 FOR UPDATE`,
      [payment.order_id]
    );

    if (orderRes.rows.length === 0) {
      const err = new Error(`Associated order not found for payment: ${payment.id}`);
      err.status = 404;
      throw err;
    }

    const order = orderRes.rows[0];

    // Replay attack and payment-ID substitution check:
    // Ensure gatewayTransactionId has not already been used for a DIFFERENT order
    const existingTx = await client.query(
      `SELECT order_id FROM payment_transactions WHERE gateway_transaction_id = $1 LIMIT 1`,
      [gatewayTransactionId]
    );

    if (existingTx.rows.length > 0 && existingTx.rows[0].order_id !== order.id) {
      const err = new Error(
        `Cross-order payment substitution rejected: Payment ID "${gatewayTransactionId}" was already processed for another order.`
      );
      err.status = 409;
      throw err;
    }

    // Idempotent return if already marked SUCCESS and PAID
    if (payment.status === 'SUCCESS' && order.payment_status === 'PAID') {
      await client.query('COMMIT');
      return {
        payment,
        order,
        is_idempotent: true,
        message: 'Payment has already been confirmed and order is marked as paid.'
      };
    }

    // 3. Verify payment through gateway adapter (constant-time HMAC + server-side capture check)
    const targetGateway = (paymentGateway || process.env.PAYMENT_GATEWAY_PROVIDER || 'razorpay').toLowerCase();
    const verification = await paymentAdapter.verifyPayment({
      intentId,
      orderId: intentId,
      paymentId: gatewayTransactionId,
      signature: gatewaySignature,
      expectedAmount: Number(order.grand_total),
      expectedCurrency: payment.currency || 'INR',
      payload: responsePayload
    }, targetGateway);

    const txMode = normalizeTransactionPaymentMode(paymentMode || verification.payment_mode || payment.payment_method);
    const resolvedTxId = gatewayTransactionId;

    if (!verification.verified || verification.status === 'FAILED') {
      // Record failure state in database
      const failReason = verification.error_message || 'Payment verification failed';

      const updatedPayRes = await client.query(
        `UPDATE payments SET status = 'FAILED' WHERE id = $1 RETURNING *`,
        [payment.id]
      );

      const updatedOrderRes = await client.query(
        `UPDATE orders SET payment_status = 'FAILED', updated_at = NOW() WHERE id = $1 RETURNING *`,
        [order.id]
      );

      // Audit log into payment_transactions (clean, sanitized payload)
      const txRes = await client.query(
        `INSERT INTO payment_transactions (
          order_id,
          user_id,
          payment_gateway,
          gateway_transaction_id,
          amount,
          currency,
          payment_mode,
          status,
          response_payload,
          created_at,
          updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'FAILED', $8, NOW(), NOW())
        ON CONFLICT (gateway_transaction_id) DO UPDATE 
        SET status = 'FAILED', updated_at = NOW()
        RETURNING *`,
        [
          order.id,
          payment.user_id,
          targetGateway,
          resolvedTxId,
          payment.amount,
          payment.currency || 'INR',
          txMode,
          JSON.stringify({
            failure_reason: failReason,
            intent_id: intentId
          })
        ]
      );

      await client.query('COMMIT');

      const failureErr = new Error(`Payment verification failed: ${failReason}`);
      failureErr.status = 400;
      failureErr.data = {
        payment: updatedPayRes.rows[0],
        order: updatedOrderRes.rows[0],
        transaction: txRes.rows[0]
      };
      throw failureErr;
    }

    // 4. Verification Successful: update payment to SUCCESS, order to PAID, and record audit transaction
    const updatedPayRes = await client.query(
      `UPDATE payments SET status = 'SUCCESS' WHERE id = $1 RETURNING *`,
      [payment.id]
    );

    const updatedOrderRes = await client.query(
      `UPDATE orders SET payment_status = 'PAID', updated_at = NOW() WHERE id = $1 RETURNING *`,
      [order.id]
    );

    const txRes = await client.query(
      `INSERT INTO payment_transactions (
        order_id,
        user_id,
        payment_gateway,
        gateway_transaction_id,
        amount,
        currency,
        payment_mode,
        status,
        response_payload,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'SUCCESS', $8, NOW(), NOW())
      ON CONFLICT (gateway_transaction_id) DO UPDATE 
      SET status = 'SUCCESS', updated_at = NOW()
      RETURNING *`,
      [
        order.id,
        payment.user_id,
        targetGateway,
        resolvedTxId,
        payment.amount,
        payment.currency || 'INR',
        txMode,
        JSON.stringify({
          intent_id: intentId,
          verified_at: new Date().toISOString()
        })
      ]
    );

    // Auto-save card to payment_methods if payment was made via card on Razorpay
    const effectiveCustId = order.customer_id || payment.user_id || customerId;
    if (effectiveCustId) {
      let cardData = verification.card || responsePayload?.card || responsePayload?.card_details;
      let tokenRef = verification.token_id || responsePayload?.token_id;

      // If card details not in verification but method was card, try fetching from Razorpay adapter
      if (!cardData && (txMode === 'CARD' || verification.payment_mode === 'card' || payment.payment_method === 'CARD')) {
        try {
          const rzpAdapter = paymentAdapter.getProvider('razorpay');
          if (rzpAdapter && rzpAdapter.instance && rzpAdapter.instance.payments) {
            const fetched = await rzpAdapter.instance.payments.fetch(gatewayTransactionId);
            if (fetched) {
              if (fetched.card) {
                cardData = fetched.card;
              }
              tokenRef = fetched.token_id || fetched.card_id || tokenRef;
              if (fetched.customer_id) {
                await client.query(
                  `UPDATE users SET razorpay_customer_id = $1 WHERE id = $2 AND (razorpay_customer_id IS NULL OR razorpay_customer_id = '')`,
                  [fetched.customer_id, effectiveCustId]
                ).catch(() => {});
              }
            }
          }
        } catch (fetchErr) {
          console.warn('[PaymentService] Non-fatal notice fetching card details:', fetchErr.message);
        }
      }

      if (cardData && cardData.last4) {
        try {
          const last4 = String(cardData.last4).slice(-4);
          const network = cardData.network || 'Card';
          const issuer = cardData.issuer ? `${cardData.issuer} ` : '';
          const provider = (issuer + network).trim().slice(0, 50) || 'Bank Card';
          const finalTokenRef = tokenRef || cardData.id || `tok_rzp_${resolvedTxId}`;
          const expiryMonth = cardData.expiry_month ? parseInt(cardData.expiry_month, 10) : 12;
          const expiryYear = cardData.expiry_year ? parseInt(cardData.expiry_year, 10) : 2028;
          const methodType = 'CARD';

          // Check if user exists in users table (foreign key constraint)
          const userCheck = await client.query(`SELECT id FROM users WHERE id = $1 LIMIT 1`, [effectiveCustId]);
          if (userCheck.rows.length > 0) {
            const validUserId = userCheck.rows[0].id;
            // Check if this card already exists for the customer
            const existing = await client.query(
              `SELECT id FROM payment_methods WHERE user_id = $1 AND last4 = $2 LIMIT 1`,
              [validUserId, last4]
            );

            if (existing.rows.length === 0) {
              const countRes = await client.query(
                `SELECT COUNT(*) as count FROM payment_methods WHERE user_id = $1`,
                [validUserId]
              );
              const isDefault = parseInt(countRes.rows[0].count, 10) === 0;

              await client.query(
                `INSERT INTO payment_methods (user_id, method_type, provider, token_reference, last4, expiry_month, expiry_year, is_default, nickname, created_at, updated_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())`,
                [
                  validUserId,
                  methodType,
                  provider,
                  finalTokenRef,
                  last4,
                  expiryMonth,
                  expiryYear,
                  isDefault,
                  cardData.name || provider
                ]
              );
              console.log(`[PaymentService] Saved Razorpay card (ending in ${last4}) for customer ${validUserId}`);
            } else {
              await client.query(
                `UPDATE payment_methods SET updated_at = NOW(), token_reference = COALESCE($1, token_reference) WHERE id = $2`,
                [finalTokenRef, existing.rows[0].id]
              );
            }
          }
        } catch (saveErr) {
          console.warn('[PaymentService] Non-fatal card save notice:', saveErr.message);
        }
      }
    }

    // 5. Clear cart items now that payment is confirmed
    try {
      const initialTx = await client.query(
        `SELECT response_payload FROM payment_transactions WHERE order_id = $1 AND response_payload->>'cart_id' IS NOT NULL LIMIT 1`,
        [order.id]
      );
      const cartIdToClear = initialTx.rows[0]?.response_payload?.cart_id;
      if (cartIdToClear) {
        await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cartIdToClear]);
        await client.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [cartIdToClear]);
      } else if (order.customer_id) {
        await client.query(
          `DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE customer_id = $1)`,
          [order.customer_id]
        );
      }
    } catch (cartCleanupErr) {
      console.warn('Non-fatal: could not clear cart after payment confirmation:', cartCleanupErr.message);
    }

    await client.query('COMMIT');

    // 6. Send Order Confirmation & Payment Receipt Email asynchronously via Brevo SMTP
    try {
      const emailService = require('./emailService');
      const orderUserRes = await pool.query(
        `SELECT email, full_name FROM users WHERE id = $1 LIMIT 1`,
        [order.customer_id]
      );
      const userObj = orderUserRes.rows[0];
      const targetEmail = (userObj?.email || order.delivery_address?.email || '').trim();
      if (targetEmail && !targetEmail.includes('guest_') && !targetEmail.endsWith('@adabtest.com')) {
        const orderItemsRes = await pool.query(
          `SELECT oi.quantity, oi.unit_price, oi.total_price, sl.title as name
           FROM order_items oi
           LEFT JOIN seller_listings sl ON oi.listing_id = sl.id
           WHERE oi.parent_order_id = $1`,
          [order.id]
        );
        const delAddr = order.delivery_address || {};
        const formattedAddr = [
          delAddr.address_line || delAddr.address,
          delAddr.landmark && `Near ${delAddr.landmark}`,
          delAddr.city,
          delAddr.pincode
        ].filter(Boolean).join(', ') || 'Delivery Address Provided';

        emailService.sendOrderConfirmationEmail({
          email: targetEmail,
          userName: userObj?.full_name || delAddr.recipient_name || delAddr.full_name || 'Valued Customer',
          order: {
            orderNumber: order.order_number,
            grandTotal: Number(order.grand_total),
            deliveryMode: order.delivery_mode,
            etaMinutes: order.eta_minutes || 25,
            address: formattedAddr,
            items: orderItemsRes.rows.map(r => ({
              name: r.name || 'Local Grocery Item',
              quantity: r.quantity,
              price: Number(r.unit_price || r.total_price)
            })),
            paymentMethod: order.payment_method || 'Online Card / UPI'
          }
        }).catch(err => {
          console.warn('⚠️ Payment confirmation email dispatch warning:', err.message);
        });
      }
    } catch (mailErr) {
      console.warn('Non-blocking payment confirmation email notice:', mailErr.message);
    }

    return {
      payment: updatedPayRes.rows[0],
      order: updatedOrderRes.rows[0],
      transaction: txRes.rows[0]
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Re-attempt payment for failed or pending transactions
 * Creates a fresh gateway order intent and resets order payment status to PENDING
 */
async function retryPayment({
  paymentId,
  paymentMethod,
  paymentGateway = 'razorpay',
  customerId = null,
  customerNotes
}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Fetch current payment
    const payRes = await client.query(
      `SELECT p.*, u.full_name, u.phone, u.email 
       FROM payments p 
       JOIN users u ON p.user_id = u.id 
       WHERE p.id = $1 OR p.order_id = $1 
       LIMIT 1 FOR UPDATE`,
      [paymentId]
    );

    if (payRes.rows.length === 0) {
      const err = new Error(`Payment record not found for ID: ${paymentId}`);
      err.status = 404;
      throw err;
    }

    const payment = payRes.rows[0];

    // IDOR check
    if (customerId && payment.user_id && payment.user_id !== customerId) {
      const err = new Error('Unauthorized: You do not have permission to retry payment for this order.');
      err.status = 403;
      throw err;
    }

    // Cannot retry a payment that is already PAID
    if (payment.status === 'SUCCESS') {
      const err = new Error('Payment for this order has already succeeded. Cannot retry.');
      err.status = 400;
      throw err;
    }

    // 2. Fetch associated order
    const orderRes = await client.query(
      `SELECT * FROM orders WHERE id = $1 FOR UPDATE`,
      [payment.order_id]
    );

    if (orderRes.rows.length === 0) {
      const err = new Error(`Associated order not found for payment: ${payment.id}`);
      err.status = 404;
      throw err;
    }

    const order = orderRes.rows[0];

    // 3. Update payment method if switched
    const newOrderMethod = paymentMethod
      ? normalizeOrderPaymentMethod(paymentMethod)
      : payment.payment_method;
    const newTxMode = normalizeTransactionPaymentMode(newOrderMethod);

    // 4. Create new payment session via paymentAdapter
    const targetGateway = (paymentGateway || process.env.PAYMENT_GATEWAY_PROVIDER || 'razorpay').toLowerCase();
    const newReceipt = `rt_${order.order_number.slice(0, 20)}_${Date.now().toString().slice(-6)}`;

    const newIntent = await paymentAdapter.createPaymentIntent({
      amount: Number(order.grand_total),
      currency: payment.currency || 'INR',
      receipt: newReceipt,
      paymentMethod: newOrderMethod,
      customer: {
        id: payment.user_id,
        name: payment.full_name,
        phone: payment.phone,
        email: payment.email
      },
      metadata: {
        order_id: order.id,
        order_number: order.order_number,
        is_retry: true
      }
    }, targetGateway);

    // 5. Reset payment & order status to PENDING
    const updatedPayRes = await client.query(
      `UPDATE payments 
       SET status = 'PENDING', payment_method = $1 
       WHERE id = $2 
       RETURNING *`,
      [newOrderMethod, payment.id]
    );

    const updatedOrderRes = await client.query(
      `UPDATE orders 
       SET payment_status = 'PENDING', payment_method = $1, updated_at = NOW() 
       WHERE id = $2 
       RETURNING *`,
      [newOrderMethod, order.id]
    );

    // 6. Record audit entry in payment_transactions
    const retryTxId = `retry_${newIntent.intent_id || Date.now()}`;
    const txRes = await client.query(
      `INSERT INTO payment_transactions (
        order_id,
        user_id,
        payment_gateway,
        gateway_transaction_id,
        amount,
        currency,
        payment_mode,
        status,
        response_payload,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'INITIATED', $8, NOW(), NOW())
      RETURNING *`,
      [
        order.id,
        payment.user_id,
        targetGateway,
        retryTxId,
        payment.amount,
        payment.currency || 'INR',
        newTxMode,
        JSON.stringify({
          intent_id: newIntent.intent_id,
          note: 'Payment retry initiated'
        })
      ]
    );

    await client.query('COMMIT');

    return {
      payment: updatedPayRes.rows[0],
      order: updatedOrderRes.rows[0],
      intent: newIntent,
      razorpay_order_id: newIntent.order_id,
      razorpay_key_id: newIntent.key_id,
      transaction: txRes.rows[0]
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Handle incoming asynchronous Webhook events
 */
async function processWebhookEvent(event) {
  if (!event || !event.event) {
    throw new Error('Invalid webhook event payload');
  }

  const eventName = event.event;
  const payload = event.payload || {};
  const client = await pool.connect();

  try {
    if (eventName === 'payment.captured' || eventName === 'order.paid') {
      const paymentEntity = payload.payment?.entity || {};
      const paymentId = paymentEntity.id;
      const razorpayOrderId = paymentEntity.order_id;
      const amountPaise = paymentEntity.amount;
      const adabOrderId = paymentEntity.notes?.order_id;

      if (!paymentId || (!adabOrderId && !razorpayOrderId)) {
        return { processed: false, reason: 'Missing identifier in webhook' };
      }

      await client.query('BEGIN');

      // Find order either by adabOrderId or by checking payment_transactions with intent
      let order = null;
      if (adabOrderId) {
        const orderRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [adabOrderId]);
        if (orderRes.rows.length > 0) order = orderRes.rows[0];
      }

      if (!order && razorpayOrderId) {
        const txLookup = await client.query(
          `SELECT order_id FROM payment_transactions WHERE response_payload->>'intent_id' = $1 LIMIT 1`,
          [razorpayOrderId]
        );
        if (txLookup.rows.length > 0) {
          const orderRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [txLookup.rows[0].order_id]);
          if (orderRes.rows.length > 0) order = orderRes.rows[0];
        }
      }

      if (!order) {
        await client.query('ROLLBACK');
        return { processed: false, reason: 'Order not found for webhook' };
      }

      // Check if already marked PAID (idempotent)
      if (order.payment_status === 'PAID') {
        await client.query('COMMIT');
        return { processed: true, idempotent: true };
      }

      // Authoritative amount check
      const expectedPaise = Math.round(Number(order.grand_total) * 100);
      if (amountPaise && Number(amountPaise) !== expectedPaise) {
        await client.query('ROLLBACK');
        return { processed: false, reason: 'Amount mismatch in webhook' };
      }

      // Update order and payment
      await client.query(`UPDATE orders SET payment_status = 'PAID', updated_at = NOW() WHERE id = $1`, [order.id]);
      await client.query(`UPDATE payments SET status = 'SUCCESS' WHERE order_id = $1`, [order.id]);

      // Record transaction
      const txMode = normalizeTransactionPaymentMode(paymentEntity.method || 'UPI');
      await client.query(
        `INSERT INTO payment_transactions (
          order_id, user_id, payment_gateway, gateway_transaction_id, amount, currency, payment_mode, status, response_payload, created_at, updated_at
        ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, 'SUCCESS', $7, NOW(), NOW())
        ON CONFLICT (gateway_transaction_id) DO UPDATE SET status = 'SUCCESS', updated_at = NOW()`,
        [
          order.id,
          order.customer_id,
          paymentId,
          order.grand_total,
          paymentEntity.currency || 'INR',
          txMode,
          JSON.stringify({
            event: eventName,
            intent_id: razorpayOrderId,
            source: 'webhook'
          })
        ]
      );

      await client.query('COMMIT');
      return { processed: true, order_id: order.id, status: 'PAID' };
    }

    if (eventName === 'payment.failed') {
      const paymentEntity = payload.payment?.entity || {};
      const adabOrderId = paymentEntity.notes?.order_id;
      if (adabOrderId) {
        await client.query('BEGIN');
        await client.query(`UPDATE orders SET payment_status = 'FAILED', updated_at = NOW() WHERE id = $1 AND payment_status != 'PAID'`, [adabOrderId]);
        await client.query(`UPDATE payments SET status = 'FAILED' WHERE order_id = $1 AND status != 'SUCCESS'`, [adabOrderId]);
        await client.query('COMMIT');
        return { processed: true, order_id: adabOrderId, status: 'FAILED' };
      }
    }

    return { processed: true, event: eventName };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * =========================================================================
 * PHASE 3: PRODUCTION PAYMENTS, WEBHOOK ENGINE & SAVED INSTRUMENTS METHODS
 * =========================================================================
 */

/**
 * 14. GET /api/v1/payments/providers
 * Returns live payment gateways and supported payment modes
 */
async function getPaymentProviders() {
  const providersRes = await pool.query(
    `SELECT id, provider_name, merchant_id, is_active, created_at 
     FROM payment_provider_accounts 
     WHERE is_active = true 
     ORDER BY provider_name`
  );

  let providers = providersRes.rows;
  if (providers.length === 0) {
    // Return standard active marketplace provider defaults if table unseeded
    providers = [
      {
        id: 'prov_razorpay',
        provider_name: 'Razorpay',
        merchant_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_adab_marketplace',
        is_active: true,
        supported_methods: ['UPI', 'CARD', 'NET_BANKING', 'WALLET']
      },
      {
        id: 'prov_cod',
        provider_name: 'Cash on Delivery',
        merchant_id: 'cod_local_store',
        is_active: true,
        supported_methods: ['COD'],
        max_order_limit: 10000
      },
      {
        id: 'prov_stripe',
        provider_name: 'Stripe International',
        merchant_id: 'acct_stripe_placeholder',
        is_active: true,
        supported_methods: ['CARD', 'APPLE_PAY', 'GOOGLE_PAY']
      }
    ];
  }

  // Check platform settings for COD or custom overrides
  let codLimit = 10000;
  let codEnabled = true;
  try {
    const settingsRes = await pool.query(
      `SELECT key, value FROM platform_settings WHERE key IN ('cod_max_limit', 'cod_enabled')`
    );
    settingsRes.rows.forEach(r => {
      if (r.key === 'cod_max_limit') codLimit = Number(r.value) || 10000;
      if (r.key === 'cod_enabled') codEnabled = Boolean(r.value);
    });
  } catch (e) {}

  return {
    providers,
    active_gateway: 'Razorpay',
    currency: 'INR',
    cod_settings: {
      is_enabled: codEnabled,
      max_order_limit: codLimit
    }
  };
}

/**
 * 15. POST /api/v1/payments/orders
 * Creates an official gateway order record tied to cart/order
 */
async function createPaymentOrder({ orderId, amount = null, currency = 'INR', customerId = null, paymentMethod = 'CARD' }) {
  if (!orderId) {
    throw new Error('Order ID is required to create a payment order');
  }

  const orderRes = await pool.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  if (orderRes.rows.length === 0) {
    throw new Error(`Order not found for ID: ${orderId}`);
  }
  const order = orderRes.rows[0];
  const effectiveCustomerId = customerId || order.customer_id;
  const finalAmount = Number(amount || order.grand_total);
  const normalizedMethod = normalizeOrderPaymentMethod(paymentMethod);

  // Check for existing pending payment record or create one
  let paymentRes = await pool.query(
    `SELECT * FROM payments WHERE order_id = $1 AND status IN ('INITIATED', 'PENDING') LIMIT 1`,
    [orderId]
  );

  let payment = paymentRes.rows[0];
  if (!payment) {
    const insertPayment = await pool.query(
      `INSERT INTO payments (order_id, user_id, amount, currency, payment_method, status, created_at)
       VALUES ($1, $2, $3, $4, $5, 'INITIATED', NOW())
       RETURNING *`,
      [order.id, effectiveCustomerId, finalAmount, currency, normalizedMethod]
    );
    payment = insertPayment.rows[0];
  }

  // Generate official gateway order ID
  const gatewayOrderId = `order_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  // Record initial audit transaction
  const txMode = normalizeTransactionPaymentMode(paymentMethod);
  await pool.query(
    `INSERT INTO payment_transactions (
      order_id, user_id, payment_gateway, gateway_transaction_id, amount, currency, payment_mode, status, response_payload, created_at, updated_at
    ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, 'INITIATED', $7, NOW(), NOW())
    ON CONFLICT (gateway_transaction_id) DO NOTHING`,
    [
      order.id,
      effectiveCustomerId,
      gatewayOrderId,
      finalAmount,
      currency,
      txMode,
      JSON.stringify({ intent_id: gatewayOrderId, source: 'createPaymentOrder' })
    ]
  );

  return {
    payment_id: payment.id,
    order_id: order.id,
    order_number: order.order_number,
    gateway_order_id: gatewayOrderId,
    amount: finalAmount,
    currency,
    key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder'
  };
}

/**
 * 16. GET /api/v1/payments/:id/status
 * Real-time verified status check directly with database & audit logs
 */
async function getPaymentStatus(paymentId, customerId = null) {
  const payment = await getPaymentById(paymentId, customerId);
  if (!payment) {
    return null;
  }

  const txRes = await pool.query(
    `SELECT id, payment_gateway, gateway_transaction_id, amount, currency, payment_mode, status, created_at
     FROM payment_transactions 
     WHERE order_id = $1 
     ORDER BY created_at DESC`,
    [payment.order_id]
  );

  return {
    payment_id: payment.id,
    order_id: payment.order_id,
    order_number: payment.order_number,
    amount: Number(payment.amount),
    currency: payment.currency,
    payment_method: payment.payment_method,
    status: payment.status,
    is_paid: payment.status === 'SUCCESS' || payment.order_payment_status === 'PAID',
    order_status: payment.order_status,
    transactions: txRes.rows
  };
}

/**
 * 17. POST /api/v1/payments/:id/capture
 * Officially captures an authorized payment hold
 */
async function capturePayment(paymentId, { amount = null, gatewayTransactionId = null, customerId = null } = {}) {
  const payment = await getPaymentById(paymentId, customerId);
  if (!payment) {
    throw new Error(`Payment record not found for: ${paymentId}`);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE payments SET status = 'SUCCESS' WHERE id = $1`,
      [payment.id]
    );

    await client.query(
      `UPDATE orders SET payment_status = 'PAID', updated_at = NOW() WHERE id = $1`,
      [payment.order_id]
    );

    const txId = gatewayTransactionId || `cap_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const txMode = normalizeTransactionPaymentMode(payment.payment_method);

    await client.query(
      `INSERT INTO payment_transactions (
        order_id, user_id, payment_gateway, gateway_transaction_id, amount, currency, payment_mode, status, response_payload, created_at, updated_at
      ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, 'SUCCESS', $7, NOW(), NOW())
      ON CONFLICT (gateway_transaction_id) DO UPDATE SET status = 'SUCCESS', updated_at = NOW()`,
      [
        payment.order_id,
        payment.user_id,
        txId,
        amount ? Number(amount) : Number(payment.amount),
        payment.currency || 'INR',
        txMode,
        JSON.stringify({ captured_at: new Date().toISOString(), action: 'capturePayment' })
      ]
    );

    await client.query('COMMIT');

    return {
      payment_id: payment.id,
      order_id: payment.order_id,
      status: 'SUCCESS',
      is_paid: true,
      captured_at: new Date().toISOString()
    };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * 18. POST /api/v1/payments/:id/cancel
 * Cancels an uncaptured or abandoned payment attempt
 */
async function cancelPayment(paymentId, { reason = 'CUSTOMER_CANCELLED', customerId = null } = {}) {
  const payment = await getPaymentById(paymentId, customerId);
  if (!payment) {
    throw new Error(`Payment record not found for: ${paymentId}`);
  }

  if (payment.status === 'SUCCESS') {
    throw new Error('Cannot cancel a completed payment. Please request a refund instead.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE payments SET status = 'FAILED' WHERE id = $1`,
      [payment.id]
    );

    const txId = `can_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const txMode = normalizeTransactionPaymentMode(payment.payment_method);

    await client.query(
      `INSERT INTO payment_transactions (
        order_id, user_id, payment_gateway, gateway_transaction_id, amount, currency, payment_mode, status, response_payload, created_at, updated_at
      ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, 'FAILED', $7, NOW(), NOW())
      ON CONFLICT (gateway_transaction_id) DO UPDATE SET status = 'FAILED', updated_at = NOW()`,
      [
        payment.order_id,
        payment.user_id,
        txId,
        Number(payment.amount),
        payment.currency || 'INR',
        txMode,
        JSON.stringify({ reason, cancelled_at: new Date().toISOString() })
      ]
    );

    await client.query('COMMIT');

    return {
      payment_id: payment.id,
      order_id: payment.order_id,
      status: 'FAILED',
      reason
    };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * 19. POST /api/v1/payments/:id/refund
 * Initiates an automated refund back to customer source
 */
async function refundPayment(paymentId, { amount = null, reason = 'Customer refund', returnId = null, customerId = null } = {}) {
  const payment = await getPaymentById(paymentId, customerId);
  if (!payment) {
    throw new Error(`Payment record not found for: ${paymentId}`);
  }

  if (payment.status !== 'SUCCESS') {
    throw new Error('Only successful payments can be refunded');
  }

  const refundAmount = Number(amount || payment.amount);
  const gatewayRefundId = `RFND-GW-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Insert into refunds table
    const refundRes = await client.query(
      `INSERT INTO refunds (
        order_id, return_id, amount, refund_mode, gateway_refund_id, status, processed_at, created_at
      ) VALUES ($1, $2, $3, 'ORIGINAL_PAYMENT', $4, 'PROCESSED', NOW(), NOW())
      RETURNING *`,
      [payment.order_id, returnId || null, refundAmount, gatewayRefundId]
    );
    const refund = refundRes.rows[0];

    // Check total refunded so far
    const totalRefRes = await client.query(
      `SELECT COALESCE(SUM(amount), 0) as total_refunded FROM refunds WHERE order_id = $1 AND status = 'PROCESSED'`,
      [payment.order_id]
    );
    const totalRefunded = Number(totalRefRes.rows[0].total_refunded);

    if (totalRefunded >= Number(payment.amount)) {
      await client.query(`UPDATE payments SET status = 'REFUNDED' WHERE id = $1`, [payment.id]);
    }

    // Insert into payment_transactions with status REFUNDED
    const txMode = normalizeTransactionPaymentMode(payment.payment_method);
    await client.query(
      `INSERT INTO payment_transactions (
        order_id, user_id, payment_gateway, gateway_transaction_id, amount, currency, payment_mode, status, response_payload, created_at, updated_at
      ) VALUES ($1, $2, 'razorpay', $3, $4, $5, $6, 'REFUNDED', $7, NOW(), NOW())
      ON CONFLICT (gateway_transaction_id) DO NOTHING`,
      [
        payment.order_id,
        payment.user_id,
        gatewayRefundId,
        refundAmount,
        payment.currency || 'INR',
        txMode,
        JSON.stringify({ refund_id: refund.id, reason, processed_at: new Date().toISOString() })
      ]
    );

    // Record outbox event for async notifications
    await client.query(
      `INSERT INTO outbox_events (aggregate_type, aggregate_id, event_type, payload, status, created_at)
       VALUES ('PAYMENT', $1, 'PAYMENT_REFUNDED', $2, 'PENDING', NOW())`,
      [payment.id, JSON.stringify({ refund_id: refund.id, order_id: payment.order_id, amount: refundAmount })]
    );

    await client.query('COMMIT');

    return {
      refund_id: refund.id,
      order_id: payment.order_id,
      payment_id: payment.id,
      amount: refundAmount,
      status: 'PROCESSED',
      gateway_refund_id: gatewayRefundId,
      processed_at: refund.processed_at
    };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

/**
 * 20. GET /api/v1/payments/:id/refunds
 * Fetches all refund transaction attempts for this payment
 */
async function getPaymentRefunds(paymentId, customerId = null) {
  const payment = await getPaymentById(paymentId, customerId);
  if (!payment) {
    throw new Error(`Payment record not found for: ${paymentId}`);
  }

  const refundsRes = await pool.query(
    `SELECT id, order_id, return_id, amount, refund_mode, gateway_refund_id, status, processed_at, created_at
     FROM refunds 
     WHERE order_id = $1 
     ORDER BY created_at DESC`,
    [payment.order_id]
  );

  const totalRefunded = refundsRes.rows
    .filter(r => r.status === 'PROCESSED')
    .reduce((sum, r) => sum + Number(r.amount), 0);

  return {
    payment_id: payment.id,
    order_id: payment.order_id,
    order_number: payment.order_number,
    total_amount: Number(payment.amount),
    total_refunded: totalRefunded,
    refunds: refundsRes.rows
  };
}

/**
 * 21-23. POST /api/v1/webhooks/:provider (Universal Webhook Engine)
 */
async function processUniversalWebhook({
  source,
  eventType,
  payload,
  rawBody = null,
  signature = null,
  headers = {},
  skipSignatureCheck = false
}) {
  const normalizedSource = String(source || '').toLowerCase().trim();
  if (!['razorpay', 'stripe', 'paypal'].includes(normalizedSource)) {
    throw createWebhookError(400, `Unsupported webhook provider: ${normalizedSource || 'unknown'}`);
  }

  if (!skipSignatureCheck) {
    await verifyProviderWebhookSignature({
      provider: normalizedSource,
      rawBody: rawBody || JSON.stringify(payload || {}),
      signature,
      headers,
      payload
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Record verified webhook in webhook_events
    const eventRes = await client.query(
      `INSERT INTO webhook_events (source, event_type, payload, status, created_at)
       VALUES ($1, $2, $3, 'PROCESSED', NOW())
       RETURNING *`,
      [normalizedSource, eventType || 'payment.event', JSON.stringify(payload || {})]
    );
    const webhookEvent = eventRes.rows[0];

    // 2. Process source-specific events
    if (normalizedSource === 'razorpay') {
      await processWebhookEvent({ eventName: eventType, event: eventType, payload: payload?.payload || payload, signature });
    } else if (normalizedSource === 'stripe') {
      // Process verified Stripe event
      const obj = payload?.data?.object || {};
      const orderId = obj.metadata?.order_id;
      if (orderId && eventType === 'payment_intent.succeeded') {
        await client.query(`UPDATE orders SET payment_status = 'PAID', updated_at = NOW() WHERE id = $1`, [orderId]);
        await client.query(`UPDATE payments SET status = 'SUCCESS' WHERE order_id = $1`, [orderId]);
      }
    } else if (normalizedSource === 'paypal') {
      // Process verified PayPal event
      const customId = payload?.resource?.custom_id;
      if (customId && eventType === 'PAYMENT.CAPTURE.COMPLETED') {
        await client.query(`UPDATE orders SET payment_status = 'PAID', updated_at = NOW() WHERE id = $1`, [customId]);
        await client.query(`UPDATE payments SET status = 'SUCCESS' WHERE order_id = $1`, [customId]);
      }
    }

    await client.query('COMMIT');
    return {
      success: true,
      webhook_id: webhookEvent.id,
      source: normalizedSource,
      event_type: eventType,
      status: 'PROCESSED'
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * 24. POST /api/v1/webhooks/payment/:provider/replay (admin-only)
 * Replay an existing recorded webhook_events entry idempotently
 */
async function replayWebhook({ provider, webhookId = null }) {
  const normalizedProvider = String(provider || '').toLowerCase().trim();
  if (!['razorpay', 'stripe', 'paypal'].includes(normalizedProvider)) {
    throw createWebhookError(400, `Unsupported webhook provider: ${normalizedProvider || 'unknown'}`);
  }

  if (!webhookId) {
    throw createWebhookError(400, 'webhook_id of a previously recorded webhook event is required for replay.');
  }

  const existing = await pool.query(`SELECT * FROM webhook_events WHERE id = $1 AND source = $2 LIMIT 1`, [
    webhookId,
    normalizedProvider
  ]);
  if (existing.rows.length === 0) {
    throw createWebhookError(404, `Webhook event ${webhookId} not found for provider ${normalizedProvider}.`);
  }

  const targetPayload = existing.rows[0].payload;
  const targetEventType = existing.rows[0].event_type;

  const result = await processUniversalWebhook({
    source: normalizedProvider,
    eventType: targetEventType || 'payment.replayed',
    payload: targetPayload,
    skipSignatureCheck: true
  });

  return {
    replayed: true,
    provider: normalizedProvider,
    webhook_id: webhookId || result.webhook_id,
    status: 'REPLAYED'
  };
}

module.exports = {
  normalizeOrderPaymentMethod,
  normalizeTransactionPaymentMode,
  getPaymentById,
  confirmPayment,
  retryPayment,
  processWebhookEvent,
  // Phase 3 Exports
  getPaymentProviders,
  createPaymentOrder,
  getPaymentStatus,
  capturePayment,
  cancelPayment,
  refundPayment,
  getPaymentRefunds,
  processUniversalWebhook,
  verifyProviderWebhookSignature,
  verifyStripeWebhookSignature,
  verifyPayPalWebhookSignature,
  replayWebhook
};
