const paymentService = require('../services/paymentService');
const paymentAdapter = require('../services/paymentAdapter');
const { formatError } = require('../utils/errorHandler');
const { requireAuthenticatedUser } = require('../middleware/auth');

/**
 * GET /api/v1/payments/:id
 * Fetch payment and transaction audit records by payment ID or order ID with ownership check
 */
async function getPayment(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({
        status: 'error',
        message: 'Payment ID or Order ID is required'
      });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const payment = await paymentService.getPaymentById(id, customerId);
    if (!payment) {
      return res.status(404).json({
        status: 'error',
        message: `Payment record not found for: ${id}`
      });
    }

    return res.json({
      status: 'success',
      data: payment
    });
  } catch (error) {
    console.error('Error fetching payment:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * POST /api/v1/payments/:id/confirm
 * Verifies gateway transaction signature, enforces customer ownership,
 * checks authoritative amounts, guards against replay attacks, updates payment and order status,
 * and inserts audit record into payment_transactions
 */
async function confirmPayment(req, res) {
  try {
    const { id } = req.params;
    const {
      gateway_transaction_id,
      gateway_signature,
      intent_id,
      payment_gateway = 'razorpay',
      payment_mode,
      response_payload = {}
    } = req.body;

    if (!id) {
      return res.status(400).json({
        status: 'error',
        message: 'Payment ID or Order ID parameter is required'
      });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const result = await paymentService.confirmPayment({
      paymentId: id,
      gatewayTransactionId: gateway_transaction_id,
      gatewaySignature: gateway_signature,
      intentId: intent_id,
      paymentGateway: payment_gateway,
      paymentMode: payment_mode,
      customerId,
      responsePayload: {
        ...(response_payload || {}),
        card: req.body.card || req.body.card_details || (response_payload && response_payload.card),
        save_card: req.body.save_card !== undefined ? req.body.save_card : (response_payload && response_payload.save_card)
      }
    });

    return res.status(200).json({
      status: 'success',
      message: result.message || 'Payment confirmed successfully',
      data: result
    });
  } catch (error) {
    console.error('Error confirming payment:', error.message);
    const { statusCode, response } = formatError(error);
    if (error.data) {
      response.data = error.data;
    }
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * POST /api/v1/payments/:id/retry
 * Re-attempts payment for failed or pending orders.
 * Creates a fresh gateway intent and resets order payment status to PENDING.
 */
async function retryPayment(req, res) {
  try {
    const { id } = req.params;
    const {
      payment_method,
      payment_gateway = 'razorpay',
      customer_notes
    } = req.body;

    if (!id) {
      return res.status(400).json({
        status: 'error',
        message: 'Payment ID or Order ID parameter is required'
      });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const result = await paymentService.retryPayment({
      paymentId: id,
      paymentMethod: payment_method,
      paymentGateway: payment_gateway,
      customerId,
      customerNotes: customer_notes
    });

    return res.status(200).json({
      status: 'success',
      message: 'Payment retry initiated successfully',
      data: result
    });
  } catch (error) {
    console.error('Error retrying payment:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * POST /api/v1/payments/webhook
 * Handles asynchronous Razorpay webhook events with HMAC signature verification
 */
async function handleWebhook(req, res) {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (!signature) {
      return res.status(400).json({
        status: 'error',
        message: 'Missing x-razorpay-signature header in webhook request'
      });
    }

    // Verify webhook signature against raw request body
    const rawBody = req.rawBody || JSON.stringify(req.body);
    const isValid = paymentAdapter.verifyWebhookSignature({
      rawBody,
      signature
    });

    if (!isValid) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid webhook signature'
      });
    }

    const result = await paymentService.processWebhookEvent(req.body);

    return res.status(200).json({
      status: 'success',
      message: 'Webhook processed successfully',
      data: result
    });
  } catch (error) {
    console.error('Webhook error:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 14. GET /api/v1/payments/providers
 * Returns live payment gateways and supported payment modes
 */
async function getProviders(req, res) {
  try {
    const data = await paymentService.getPaymentProviders();
    return res.json({
      status: 'success',
      data
    });
  } catch (error) {
    console.error('Error fetching payment providers:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 15. POST /api/v1/payments/orders
 * Creates an official gateway order record tied to cart/order
 */
async function createOrder(req, res) {
  try {
    const { order_id, amount, currency = 'INR', payment_method = 'CARD' } = req.body;
    const effectiveCustomerId = requireAuthenticatedUser(req, res);
    if (!effectiveCustomerId) return;

    const data = await paymentService.createPaymentOrder({
      orderId: order_id,
      amount,
      currency,
      customerId: effectiveCustomerId,
      paymentMethod: payment_method
    });

    return res.status(201).json({
      status: 'success',
      message: 'Payment order created',
      data
    });
  } catch (error) {
    console.error('Error creating payment order:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 16. GET /api/v1/payments/:id/status
 * Real-time verified status check directly with database & audit logs
 */
async function getStatus(req, res) {
  try {
    const { id } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const data = await paymentService.getPaymentStatus(id, customerId);

    if (!data) {
      return res.status(404).json({
        status: 'error',
        message: `Payment record not found for: ${id}`
      });
    }

    return res.json({
      status: 'success',
      data
    });
  } catch (error) {
    console.error('Error fetching payment status:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 17. POST /api/v1/payments/:id/capture
 * Officially captures an authorized payment hold
 */
async function capture(req, res) {
  try {
    const { id } = req.params;
    const { amount, gateway_transaction_id } = req.body || {};
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const data = await paymentService.capturePayment(id, {
      amount,
      gatewayTransactionId: gateway_transaction_id,
      customerId
    });

    return res.json({
      status: 'success',
      message: 'Payment captured successfully',
      data
    });
  } catch (error) {
    console.error('Error capturing payment:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 18. POST /api/v1/payments/:id/cancel
 * Cancels an uncaptured or abandoned payment attempt
 */
async function cancel(req, res) {
  try {
    const { id } = req.params;
    const { reason = 'CUSTOMER_CANCELLED' } = req.body || {};
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const data = await paymentService.cancelPayment(id, {
      reason,
      customerId
    });

    return res.json({
      status: 'success',
      message: 'Payment cancelled successfully',
      data
    });
  } catch (error) {
    console.error('Error cancelling payment:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 19. POST /api/v1/payments/:id/refund
 * Initiates an automated refund back to customer source
 */
async function refund(req, res) {
  try {
    const { id } = req.params;
    const { amount, reason = 'Customer refund', return_id } = req.body || {};
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const data = await paymentService.refundPayment(id, {
      amount,
      reason,
      returnId: return_id,
      customerId
    });

    return res.status(200).json({
      status: 'success',
      message: 'Refund initiated successfully',
      data
    });
  } catch (error) {
    console.error('Error refunding payment:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 20. GET /api/v1/payments/:id/refunds
 * Fetches all refund transaction attempts for this payment
 */
async function getRefunds(req, res) {
  try {
    const { id } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const data = await paymentService.getPaymentRefunds(id, customerId);

    return res.json({
      status: 'success',
      data
    });
  } catch (error) {
    console.error('Error fetching refunds:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || statusCode).json(response);
  }
}

/**
 * 21-23. POST /api/v1/webhooks/:provider
 */
async function handleUniversalWebhook(req, res) {
  try {
    const provider = (req.params.provider || req.path.split('/').filter(Boolean).pop() || '').toLowerCase();
    if (!['razorpay', 'stripe', 'paypal'].includes(provider)) {
      return res.status(400).json({
        status: 'error',
        message: `Unsupported webhook provider: ${provider || 'unknown'}`
      });
    }

    const signature =
      req.headers['x-razorpay-signature'] ||
      req.headers['stripe-signature'] ||
      req.headers['paypal-transmission-sig'] ||
      null;

    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const eventType = req.body?.event || req.body?.event_type || req.body?.type || `${provider}.event`;

    const result = await paymentService.processUniversalWebhook({
      source: provider,
      eventType,
      payload: req.body,
      rawBody,
      signature,
      headers: req.headers
    });

    return res.status(200).json({
      status: 'success',
      message: `Webhook for ${provider} processed successfully`,
      data: result
    });
  } catch (error) {
    console.error('Universal webhook error:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || error.statusCode || statusCode).json(response);
  }
}

/**
 * 24. POST /api/v1/webhooks/payment/:provider/replay (admin-only)
 */
async function replayWebhook(req, res) {
  try {
    const actorId = requireAuthenticatedUser(req, res);
    if (!actorId) return;

    const role = String(req.user?.userType || req.user?.user_type || req.user?.role || '').toUpperCase();
    if (role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Only administrators can replay webhooks.'
      });
    }

    const { provider } = req.params;
    const { webhook_id } = req.body || {};

    const result = await paymentService.replayWebhook({
      provider: (provider || '').toLowerCase(),
      webhookId: webhook_id
    });

    return res.status(200).json({
      status: 'success',
      message: `Webhook event for ${provider} replayed successfully`,
      data: result
    });
  } catch (error) {
    console.error('Webhook replay error:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.status || error.statusCode || statusCode).json(response);
  }
}

module.exports = {
  getPayment,
  confirmPayment,
  retryPayment,
  handleWebhook,
  // Phase 3 Exports
  getProviders,
  createOrder,
  getStatus,
  capture,
  cancel,
  refund,
  getRefunds,
  handleUniversalWebhook,
  replayWebhook
};
