const cartService = require('../services/cartService');
const checkoutService = require('../services/checkoutService');
const orderService = require('../services/orderService');
const paymentAdapter = require('../services/paymentAdapter');
const { formatError } = require('../utils/errorHandler');

/**
 * Checkout Controller with empty-cart guards and structured error handling
 */

/**
 * POST /api/v1/checkout/preview
 * Validates stock, calculates delivery fees & discounts, and returns full bill breakdown
 */
async function previewCheckout(req, res) {
  try {
    const {
      cart_id,
      customer_id,
      session_token,
      delivery_speed = 'STANDARD',
      coupon_code = null
    } = req.body;

    let targetCartId = cart_id;
    if (!targetCartId) {
      const token = session_token || req.headers['x-session-token'] || 'guest-session';
      const cart = await cartService.getOrCreateCart({
        customerId: customer_id,
        sessionToken: token
      });
      targetCartId = cart.id;
    }

    const preview = await checkoutService.calculateCheckoutPreview(targetCartId, {
      deliverySpeed: delivery_speed,
      couponCode: coupon_code || undefined
    });

    // Guard: Empty cart
    if (preview.item_count === 0 || !preview.items || preview.items.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Your cart is empty. Please add items to preview checkout.'
      });
    }

    return res.json({
      status: 'success',
      data: preview
    });
  } catch (error) {
    console.error('Error previewing checkout:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * POST /api/v1/checkout/place-order
 * Validates cart content, address, payment method, and places order
 */
async function placeOrder(req, res) {
  try {
    const {
      cart_id,
      customer_id,
      session_token,
      customer_name,
      customer_phone,
      customer_email,
      delivery_address,
      delivery_speed = 'STANDARD',
      payment_method = 'UPI',
      coupon_code = null,
      points_redeemed = 0
    } = req.body;

    const resolvedCustomerId = customer_id || req.headers['x-user-id'] || null;

    let targetCartId = cart_id;
    if (!targetCartId) {
      const token = session_token || req.headers['x-session-token'] || 'guest-session';
      const cart = await cartService.getOrCreateCart({
        customerId: resolvedCustomerId,
        sessionToken: token
      });
      targetCartId = cart.id;
    }

    // Try resolving customer ID from cart if not explicitly provided
    let effectiveCustomerId = resolvedCustomerId;
    if (!effectiveCustomerId && targetCartId) {
      try {
        const cartUserRes = await pool.query('SELECT customer_id FROM carts WHERE id = $1', [targetCartId]);
        if (cartUserRes.rows.length > 0 && cartUserRes.rows[0].customer_id) {
          effectiveCustomerId = cartUserRes.rows[0].customer_id;
        }
      } catch (e) {}
    }

    // 1. Guard: Check if cart has items before attempting transaction
    const cartItems = await cartService.getCartItems(targetCartId);
    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot place an order with an empty cart. Please add items to your cart first.'
      });
    }

    // 2. Guard: Delivery address validation
    if (!delivery_address || typeof delivery_address !== 'object') {
      return res.status(400).json({
        status: 'error',
        message: 'A valid delivery address is required to place an order.'
      });
    }

    const addrLine = delivery_address.address_line || delivery_address.address;
    if (!addrLine || typeof addrLine !== 'string' || addrLine.trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'Delivery address line cannot be empty.'
      });
    }

    // 3. Process order in database transaction
    const order = await orderService.createOrderFromCart({
      cartId: targetCartId,
      customerId: effectiveCustomerId,
      customerName: customer_name,
      customerPhone: customer_phone,
      customerEmail: customer_email,
      deliveryAddress: delivery_address,
      deliverySpeed: delivery_speed,
      paymentMethod: payment_method,
      couponCode: coupon_code || undefined,
      pointsRedeemed: points_redeemed || 0
    });

    // 4. Initialize Razorpay order intent for online digital payments
    let paymentIntent = null;
    const isOnlinePayment = order.payment_method !== 'CASH_ON_DELIVERY';
    if (isOnlinePayment) {
      try {
        paymentIntent = await paymentAdapter.createPaymentIntent({
          amount: Number(order.grand_total),
          currency: 'INR',
          receipt: order.order_number,
          paymentMethod: order.payment_method,
          customer: {
            id: effectiveCustomerId || order.customer_id,
            name: customer_name || order.customer?.full_name,
            phone: customer_phone || order.customer?.phone,
            email: customer_email || order.customer?.email
          },
          metadata: {
            order_id: order.id,
            order_number: order.order_number
          }
        });
      } catch (intentErr) {
        console.error('Could not create payment intent for order:', intentErr.message);
        paymentIntent = {
          error: intentErr.message,
          requires_retry: true
        };
      }
    }

    return res.status(201).json({
      status: 'success',
      message: 'Order placed successfully',
      data: {
        order_id: order.id,
        order_number: order.order_number,
        customer_id: order.customer_id,
        customer: order.customer ? {
          id: order.customer.id,
          name: order.customer.full_name || order.customer.name,
          phone: order.customer.phone,
          email: order.customer.email
        } : (customer_name || customer_phone ? {
          id: order.customer_id,
          name: customer_name,
          phone: customer_phone,
          email: customer_email
        } : null),
        payment_id: order.payment ? order.payment.id : null,
        order_status: order.order_status,
        payment_status: order.payment_status,
        payment_method: order.payment_method,
        delivery_mode: order.delivery_mode,
        eta_minutes: order.eta_minutes,
        grand_total: order.grand_total,
        total_mrp: order.total_mrp,
        delivery_fee: order.delivery_fee,
        delivery_address: order.delivery_address,
        seller_orders_count: order.seller_orders ? order.seller_orders.length : 0,
        seller_orders: order.seller_orders,
        created_at: order.created_at,
        payment_intent: paymentIntent,
        razorpay_order_id: paymentIntent?.order_id || null,
        razorpay_key_id: paymentIntent?.key_id || null,
        razorpay_customer_id: paymentIntent?.customer_id || null
      }
    });
  } catch (error) {
    console.error('Error placing order:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * POST /api/v1/checkout/payment-intent
 * Initializes payment session with amount, currency (INR), and receipt IDs
 * Decoupled through paymentAdapter (supports mock, razorpay, etc.)
 */
async function createPaymentIntent(req, res) {
  try {
    const {
      cart_id,
      customer_id,
      session_token,
      amount,
      currency = 'INR',
      delivery_speed = 'STANDARD',
      coupon_code = null,
      payment_method = 'UPI',
      customer_name,
      customer_phone,
      customer_email,
      receipt = null,
      provider = null
    } = req.body;

    let targetCartId = cart_id;
    let preview = null;
    let finalAmount = 0;

    // 1. If cart_id or session token is available, resolve cart and calculate authoritative total
    const token = session_token || req.headers['x-session-token'];
    if (targetCartId || token || customer_id) {
      if (!targetCartId) {
        const cart = await cartService.getOrCreateCart({
          customerId: customer_id,
          sessionToken: token || 'guest-session'
        });
        targetCartId = cart.id;
      }

      const cartItems = await cartService.getCartItems(targetCartId);
      if (!cartItems || cartItems.length === 0) {
        if (!amount) {
          return res.status(400).json({
            status: 'error',
            message: 'Your cart is empty. Please add items before initializing payment.'
          });
        }
      } else {
        // Re-check preview & stock boundaries server-side
        preview = await checkoutService.calculateCheckoutPreview(targetCartId, {
          deliverySpeed: delivery_speed,
          couponCode: coupon_code
        });

        if (!preview.stock_validation.is_valid) {
          const issue = preview.stock_validation.issues[0];
          return res.status(400).json({
            status: 'error',
            message: `Cannot initialize payment: ${issue.message || 'Stock validation failed'}`
          });
        }

        finalAmount = Number(preview.pricing.grand_total);
      }
    }

    // If no cart total was resolved, fall back to explicit amount passed in request
    if (finalAmount <= 0) {
      if (amount && Number(amount) > 0) {
        finalAmount = Number(amount);
      } else {
        return res.status(400).json({
          status: 'error',
          message: 'A valid amount > 0 or a non-empty cart is required to create a payment intent.'
        });
      }
    }

    // 2. Generate receipt identifier
    const receiptId = receipt || `rcpt_${targetCartId ? targetCartId.slice(0, 8) : Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    // 3. Delegate to payment abstraction adapter
    const intent = await paymentAdapter.createPaymentIntent({
      amount: finalAmount,
      currency: currency || 'INR',
      receipt: receiptId,
      paymentMethod: payment_method,
      customer: {
        id: customer_id || null,
        name: customer_name,
        phone: customer_phone,
        email: customer_email
      },
      metadata: {
        cart_id: targetCartId || null,
        delivery_speed,
        coupon_code,
        item_count: preview ? preview.item_count : 1
      }
    }, provider);

    return res.status(200).json({
      status: 'success',
      message: 'Payment intent created successfully',
      data: intent
    });
  } catch (error) {
    console.error('Error creating payment intent:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * GET /api/v1/checkout/delivery-slots
 * Returns available delivery slots for inspection
 */
async function getDeliverySlots(req, res) {
  try {
    const { zone_id, store_id, date } = req.query;
    const slots = await checkoutService.getDeliverySlots({
      zoneId: zone_id || null,
      storeId: store_id || null,
      date: date || null
    });

    return res.json({
      status: 'success',
      data: slots
    });
  } catch (error) {
    console.error('Error fetching delivery slots:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * POST or GET /api/v1/checkout/serviceability
 * Inspects whether the delivery address / pincode is serviceable
 */
async function checkServiceability(req, res) {
  try {
    const body = req.method === 'POST' ? req.body : req.query;
    const { pincode, address_line, store_id, cart_id } = body;

    const serviceability = await checkoutService.checkServiceability({
      pincode,
      addressLine: address_line,
      storeId: store_id,
      cartId: cart_id
    });

    return res.json({
      status: 'success',
      data: serviceability
    });
  } catch (error) {
    console.error('Error checking checkout serviceability:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * Helper to resolve cart_id from params, body, query, or session
 */
async function resolveCartId(req) {
  let targetCartId = req.query?.cart_id || req.body?.cart_id || null;
  if (!targetCartId) {
    const token = req.query?.session_token || req.body?.session_token || req.headers['x-session-token'] || 'guest-session';
    const customerId = req.query?.customer_id || req.body?.customer_id || req.headers['x-user-id'] || null;
    const cart = await cartService.getOrCreateCart({
      customerId,
      sessionToken: token
    });
    targetCartId = cart.id;
  }
  return targetCartId;
}

/**
 * 1. GET /api/v1/checkout/summary
 * Multi-seller checkout summary with itemized seller packages, taxes, platform fee, and payable total
 */
async function getSummary(req, res) {
  try {
    const cartId = await resolveCartId(req);
    const customerId = req.query?.customer_id || req.headers['x-user-id'] || null;
    const sessionToken = req.query?.session_token || req.headers['x-session-token'] || null;
    const deliverySpeed = req.query?.delivery_speed || 'STANDARD';
    const couponCode = req.query?.coupon_code || null;
    const addressId = req.query?.address_id || null;

    const summary = await checkoutService.getCheckoutSummary(cartId, {
      customerId,
      sessionToken,
      deliverySpeed,
      couponCode,
      addressId
    });

    return res.json({
      status: 'success',
      data: summary
    });
  } catch (error) {
    console.error('Error fetching checkout summary:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * 2. POST /api/v1/checkout/address
 * Locks delivery address into active checkout session and re-verifies serviceability
 */
async function lockAddress(req, res) {
  try {
    const cartId = await resolveCartId(req);
    const customerId = req.body?.customer_id || req.headers['x-user-id'] || null;
    const sessionToken = req.body?.session_token || req.headers['x-session-token'] || null;
    const { address_id, address } = req.body;

    const result = await checkoutService.lockCheckoutAddress(cartId, {
      customerId,
      sessionToken,
      addressId: address_id,
      address
    });

    return res.json({
      status: 'success',
      message: 'Delivery address locked to checkout session',
      data: result
    });
  } catch (error) {
    console.error('Error locking checkout address:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * 3. POST /api/v1/checkout/delivery-slot
 * Selects and confirms delivery date and time window
 */
async function selectDeliverySlot(req, res) {
  try {
    const cartId = await resolveCartId(req);
    const customerId = req.body?.customer_id || req.headers['x-user-id'] || null;
    const sessionToken = req.body?.session_token || req.headers['x-session-token'] || null;
    const { slot_id, slot_date, slot_time } = req.body;

    const result = await checkoutService.confirmDeliverySlot(cartId, {
      customerId,
      sessionToken,
      slotId: slot_id,
      slotDate: slot_date,
      slotTime: slot_time
    });

    return res.json({
      status: 'success',
      message: 'Delivery slot confirmed',
      data: result
    });
  } catch (error) {
    console.error('Error confirming delivery slot:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * 4. POST /api/v1/checkout/shipping-method
 * Updates shipping speed per seller / package
 */
async function selectShippingMethod(req, res) {
  try {
    const cartId = await resolveCartId(req);
    const customerId = req.body?.customer_id || req.headers['x-user-id'] || null;
    const sessionToken = req.body?.session_token || req.headers['x-session-token'] || null;
    const { shipping_method = 'STANDARD', seller_preferences = {} } = req.body;

    const result = await checkoutService.updateShippingMethod(cartId, {
      customerId,
      sessionToken,
      shippingMethod: shipping_method,
      sellerPreferences: seller_preferences
    });

    return res.json({
      status: 'success',
      message: 'Shipping method updated',
      data: result
    });
  } catch (error) {
    console.error('Error updating shipping method:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * 5. POST /api/v1/checkout/payment-method
 * Validates eligibility and locks payment method
 */
async function selectPaymentMethod(req, res) {
  try {
    const cartId = await resolveCartId(req);
    const customerId = req.body?.customer_id || req.headers['x-user-id'] || null;
    const sessionToken = req.body?.session_token || req.headers['x-session-token'] || null;
    const { payment_method = 'RAZORPAY', upi_id = null } = req.body;

    const result = await checkoutService.lockPaymentMethod(cartId, {
      customerId,
      sessionToken,
      paymentMethod: payment_method,
      upiId: upi_id
    });

    return res.json({
      status: 'success',
      message: 'Payment method locked',
      data: result
    });
  } catch (error) {
    console.error('Error locking payment method:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * 6. POST /api/v1/checkout/validate
 * Atomic pre-payment transaction validator & inventory reservation locker
 */
async function validateCheckout(req, res) {
  try {
    const cartId = await resolveCartId(req);
    const customerId = req.body?.customer_id || req.headers['x-user-id'] || null;
    const sessionToken = req.body?.session_token || req.headers['x-session-token'] || null;
    const { address_id, coupon_code } = req.body;

    const result = await checkoutService.validateCheckoutAndReserve(cartId, {
      customerId,
      sessionToken,
      addressId: address_id,
      couponCode: coupon_code
    });

    if (!result.isValid) {
      return res.status(400).json({
        status: 'error',
        message: 'Checkout validation failed',
        data: result
      });
    }

    return res.json({
      status: 'success',
      message: 'Checkout validated and inventory reserved',
      data: result
    });
  } catch (error) {
    console.error('Error validating checkout:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

/**
 * 7. POST /api/v1/checkout/idempotency-check
 * Checks and registers client idempotency keys
 */
async function idempotencyCheck(req, res) {
  try {
    const key = req.headers['x-idempotency-key'] || req.body?.idempotency_key || req.body?.key;
    if (!key) {
      return res.status(400).json({
        status: 'error',
        message: 'Idempotency key is required (in header x-idempotency-key or body idempotency_key)'
      });
    }

    const userId = req.headers['x-user-id'] || req.body?.user_id || req.body?.customer_id || null;
    const requestPath = req.body?.request_path || req.originalUrl || '/api/v1/checkout/place-order';

    const result = await checkoutService.checkIdempotency({
      key,
      userId,
      requestPath
    });

    if (result.is_duplicate && result.status === 'IN_PROGRESS') {
      return res.status(409).json({
        status: 'conflict',
        message: result.message,
        data: result
      });
    }

    if (result.is_duplicate && result.status === 'COMPLETED') {
      return res.json({
        status: 'cached',
        message: 'Returning cached idempotent response',
        data: result
      });
    }

    return res.json({
      status: 'acquired',
      message: 'Idempotency key successfully registered',
      data: result
    });
  } catch (error) {
    console.error('Error checking idempotency:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(statusCode).json(response);
  }
}

module.exports = {
  previewCheckout,
  placeOrder,
  createPaymentIntent,
  getDeliverySlots,
  checkServiceability,
  // Phase 2 Handlers
  getSummary,
  lockAddress,
  selectDeliverySlot,
  selectShippingMethod,
  selectPaymentMethod,
  validateCheckout,
  idempotencyCheck
};


