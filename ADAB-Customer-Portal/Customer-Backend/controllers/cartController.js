const cartService = require('../services/cartService');
const checkoutService = require('../services/checkoutService');
const { formatError, validatePositiveQuantity } = require('../utils/errorHandler');
const { getAuthenticatedUserId } = require('../middleware/auth');

/**
 * Cart Controller with strict JWT/guest-session ownership verification and error handling
 */

/**
 * Resolve caller identity safely:
 * - Authenticated customer ID is derived ONLY from a verified JWT (via optionalAuth/requireAuth
 *   or verified Bearer token). Never trusts x-user-id, x-customer-id, query params, or body IDs.
 * - Guest callers are identified strictly via their session token.
 */
function resolveSession(req) {
  const body = req.body || {};
  const query = req.query || {};
  const headers = req.headers || {};

  const customerId = getAuthenticatedUserId(req);

  const rawSessionToken =
    headers['x-session-token'] ||
    headers['session-token'] ||
    query.session_token ||
    body.session_token ||
    null;
  const sessionToken =
    typeof rawSessionToken === 'string' && rawSessionToken.trim() !== ''
      ? rawSessionToken.trim()
      : null;

  return { customerId, sessionToken };
}

function sendCartError(res, error) {
  if (error && error.statusCode) {
    return res.status(error.statusCode).json({
      status: 'error',
      ...(error.code ? { code: error.code } : {}),
      message: error.message
    });
  }
  const { statusCode, response } = formatError(error);
  return res.status(statusCode).json(response);
}

function requireCartIdentity(customerId, sessionToken, res) {
  if (!customerId && !sessionToken) {
    res.status(401).json({
      status: 'error',
      code: 'AUTH_REQUIRED',
      message: 'Authentication or a valid guest session token is required to access this cart.'
    });
    return false;
  }
  return true;
}

async function getCart(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };

    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };
    const items = await cartService.getCartItems(cart.id, effectiveOwnership);
    const summary = await checkoutService.calculateCheckoutPreview(cart.id, {
      deliverySpeed: cart.delivery_speed || 'STANDARD',
      couponCode: cart.coupon_code || null
    });

    res.setHeader('X-Session-Token', cart.session_token);
    return res.json({
      status: 'success',
      data: {
        cart,
        items,
        stores: summary.stores,
        summary
      }
    });
  } catch (error) {
    console.error('Error fetching cart:', error.message);
    return sendCartError(res, error);
  }
}

async function addItem(req, res) {
  try {
    const { listing_id, quantity = 1 } = req.body || {};
    
    // 1. Validate listing_id presence
    if (!listing_id) {
      return res.status(400).json({
        status: 'error',
        message: 'listing_id is required to add an item to the cart'
      });
    }

    // 2. Validate ordered quantity is strictly greater than 0
    const qtyCheck = validatePositiveQuantity(quantity);
    if (!qtyCheck.valid) {
      return res.status(400).json({
        status: 'error',
        message: qtyCheck.message
      });
    }

    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };

    const item = await cartService.addItemToCart(cart.id, listing_id, qtyCheck.value, effectiveOwnership);
    const items = await cartService.getCartItems(cart.id, effectiveOwnership);
    const summary = await checkoutService.calculateCheckoutPreview(cart.id, {
      deliverySpeed: cart.delivery_speed || 'STANDARD',
      couponCode: cart.coupon_code || null
    });

    res.setHeader('X-Session-Token', cart.session_token);
    return res.status(201).json({
      status: 'success',
      message: 'Item added to cart',
      data: {
        cart_id: cart.id,
        item,
        items,
        stores: summary.stores,
        summary
      }
    });
  } catch (error) {
    console.error('Error adding item to cart:', error.message);
    return sendCartError(res, error);
  }
}

async function updateItem(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    if (!requireCartIdentity(customerId, sessionToken, res)) return;
    const ownership = { customerId, sessionToken };

    const { id } = req.params;
    const { quantity, delta } = req.body || {};

    if (quantity === undefined && delta === undefined) {
      return res.status(400).json({
        status: 'error',
        message: 'Either quantity or delta (+1 / -1) is required to update an item'
      });
    }

    // Validate quantity is not negative
    if (quantity !== undefined) {
      const numQty = Number(quantity);
      if (isNaN(numQty) || numQty < 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Quantity must be 0 or a positive number'
        });
      }
    }

    // Validate delta is numeric
    if (delta !== undefined && isNaN(Number(delta))) {
      return res.status(400).json({
        status: 'error',
        message: 'Delta must be a valid numeric step (e.g. 1 or -1)'
      });
    }

    const updated = await cartService.updateCartItemQuantity(id, { quantity, delta }, ownership);
    const cartId = updated.cart_id;
    const items = await cartService.getCartItems(cartId, ownership);
    const summary = await checkoutService.calculateCheckoutPreview(cartId);

    return res.json({
      status: 'success',
      message: updated.removed ? 'Item removed from cart' : 'Cart item updated',
      data: {
        ...updated,
        item: updated,
        items,
        stores: summary.stores,
        summary
      }
    });
  } catch (error) {
    console.error('Error updating cart item:', error.message);
    return sendCartError(res, error);
  }
}

async function removeItem(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    if (!requireCartIdentity(customerId, sessionToken, res)) return;
    const ownership = { customerId, sessionToken };

    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Cart item ID is required' });
    }

    const deleted = await cartService.removeCartItem(id, ownership);
    const cartId = deleted.cart_id;
    const items = await cartService.getCartItems(cartId, ownership);
    const summary = await checkoutService.calculateCheckoutPreview(cartId);

    return res.json({
      status: 'success',
      message: 'Item removed from cart',
      data: {
        ...deleted,
        item: deleted,
        items,
        stores: summary.stores,
        summary
      }
    });
  } catch (error) {
    console.error('Error removing cart item:', error.message);
    return sendCartError(res, error);
  }
}

async function getCartSummary(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const cartId = req.query.cart_id || req.body?.cart_id || null;
    const deliverySpeed = req.query.delivery_speed || null;
    const couponCode = req.query.coupon_code || null;

    let targetCartId = cartId;
    let cart = null;
    if (!targetCartId) {
      cart = await cartService.getOrCreateCart(ownership);
      targetCartId = cart.id;
    } else {
      if (!requireCartIdentity(customerId, sessionToken, res)) return;
      cart = await cartService.assertCartOwnership(targetCartId, ownership);
      targetCartId = cart.id;
    }

    const effectiveSpeed = deliverySpeed || cart?.delivery_speed || 'STANDARD';
    const effectiveCoupon = couponCode !== null && couponCode !== undefined ? couponCode : (cart?.coupon_code || null);

    const summary = await checkoutService.calculateCheckoutPreview(targetCartId, {
      deliverySpeed: effectiveSpeed,
      couponCode: effectiveCoupon
    });

    return res.json({
      status: 'success',
      data: summary
    });
  } catch (error) {
    console.error('Error getting cart summary:', error.message);
    return sendCartError(res, error);
  }
}

async function applyCoupon(req, res) {
  try {
    const { coupon_code, cart_id } = req.body || {};
    if (!coupon_code || typeof coupon_code !== 'string' || coupon_code.trim() === '') {
      return res.status(400).json({
        status: 'error',
        message: 'A valid coupon_code string is required'
      });
    }

    const cleanCode = coupon_code.toUpperCase().trim();
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };

    let targetCartId = cart_id;
    let effectiveOwnership = ownership;
    if (!targetCartId) {
      const cart = await cartService.getOrCreateCart(ownership);
      targetCartId = cart.id;
      effectiveOwnership = { customerId, sessionToken: cart.session_token };
    } else {
      if (!requireCartIdentity(customerId, sessionToken, res)) return;
      const ownedCart = await cartService.assertCartOwnership(targetCartId, ownership);
      targetCartId = ownedCart.id;
    }

    // 1. Fetch current cart items to determine live order subtotal
    const items = await cartService.getCartItems(targetCartId, effectiveOwnership);
    if (items.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot apply coupon to an empty cart. Please add items to your cart first.'
      });
    }

    const currentSubtotal = items.reduce((sum, it) => sum + (Number(it.sell_price) * Number(it.quantity)), 0);

    // 2. Validate coupon against live PostgreSQL coupons table
    const couponValidation = await checkoutService.validateCoupon(cleanCode, {
      subtotal: currentSubtotal,
      deliveryFee: 29
    });

    if (!couponValidation.isValid) {
      return res.status(400).json({
        status: 'error',
        code: couponValidation.status,
        message: couponValidation.message,
        data: {
          coupon_code: cleanCode,
          coupon_status: couponValidation.status,
          min_order_value: couponValidation.min_order_value,
          current_subtotal: currentSubtotal
        }
      });
    }

    // 3. Link coupon code to the cart in database
    const updatedCart = await cartService.applyCartCoupon(targetCartId, cleanCode, effectiveOwnership);
    const summary = await checkoutService.calculateCheckoutPreview(targetCartId, {
      deliverySpeed: updatedCart.delivery_speed || 'EXPRESS_30M',
      couponCode: updatedCart.coupon_code
    });

    return res.json({
      status: 'success',
      message: `Coupon ${cleanCode} applied successfully`,
      data: {
        cart: updatedCart,
        stores: summary.stores,
        discount: summary.pricing.discount,
        summary
      }
    });
  } catch (error) {
    console.error('Error applying coupon:', error.message);
    return sendCartError(res, error);
  }
}

async function removeCoupon(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const body = req.body || {};
    const cart_id = body.cart_id || req.query.cart_id;

    let targetCartId = cart_id;
    let effectiveOwnership = ownership;
    if (!targetCartId) {
      const cart = await cartService.getOrCreateCart(ownership);
      targetCartId = cart.id;
      effectiveOwnership = { customerId, sessionToken: cart.session_token };
    } else {
      if (!requireCartIdentity(customerId, sessionToken, res)) return;
      const ownedCart = await cartService.assertCartOwnership(targetCartId, ownership);
      targetCartId = ownedCart.id;
    }

    // Unlink coupon code from the cart
    const updatedCart = await cartService.removeCartCoupon(targetCartId, effectiveOwnership);
    const summary = await checkoutService.calculateCheckoutPreview(targetCartId, {
      deliverySpeed: updatedCart.delivery_speed || 'EXPRESS_30M',
      couponCode: null
    });

    return res.json({
      status: 'success',
      message: 'Coupon removed successfully',
      data: {
        cart: updatedCart,
        stores: summary.stores,
        summary
      }
    });
  } catch (error) {
    console.error('Error removing coupon:', error.message);
    return sendCartError(res, error);
  }
}

async function validateCart(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const body = req.body || {};
    let targetCartId = body.cart_id || req.query.cart_id;
    let targetCart = null;
    if (!targetCartId) {
      targetCart = await cartService.getOrCreateCart(ownership);
      targetCartId = targetCart.id;
    } else {
      if (!requireCartIdentity(customerId, sessionToken, res)) return;
      targetCart = await cartService.assertCartOwnership(targetCartId, ownership);
      targetCartId = targetCart.id;
    }

    const deliverySpeed = body.delivery_speed || req.query.delivery_speed || targetCart?.delivery_speed || 'EXPRESS_30M';
    const couponCode = body.coupon_code || req.query.coupon_code || targetCart?.coupon_code || null;

    const validationResult = await checkoutService.validateCartStock(targetCartId, {
      deliverySpeed,
      couponCode,
      expectedSubtotal: body.expected_subtotal ?? body.client_subtotal,
      expectedTotal: body.expected_total ?? body.client_total,
      clientItems: body.client_items || body.items
    });

    return res.json({
      status: validationResult.isValid ? 'success' : 'fail',
      data: validationResult
    });
  } catch (error) {
    console.error('Error validating cart stock and pricing:', error.message);
    return sendCartError(res, error);
  }
}

async function mergeCart(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);

    if (!customerId) {
      return res.status(401).json({
        status: 'error',
        code: 'AUTH_REQUIRED',
        message: 'Authentication required to claim or merge a guest cart'
      });
    }

    if (!sessionToken) {
      return res.status(400).json({
        status: 'error',
        message: 'session_token or x-session-token header is required to merge a guest cart'
      });
    }

    const ownership = { customerId, sessionToken };
    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };
    const items = await cartService.getCartItems(cart.id, effectiveOwnership);
    const summary = await checkoutService.calculateCheckoutPreview(cart.id, {
      deliverySpeed: cart.delivery_speed || 'STANDARD',
      couponCode: cart.coupon_code || null
    });

    res.setHeader('X-Session-Token', cart.session_token);
    return res.json({
      status: 'success',
      message: 'Guest cart items successfully linked to customer profile',
      data: {
        cart,
        items,
        stores: summary.stores,
        summary
      }
    });
  } catch (error) {
    console.error('Error merging cart:', error.message);
    return sendCartError(res, error);
  }
}

async function getAvailableCoupons(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };
    const items = await cartService.getCartItems(cart.id, effectiveOwnership);
    const subtotal = items.reduce((sum, it) => sum + (Number(it.sell_price) * Number(it.quantity)), 0);

    const coupons = await checkoutService.getAvailableCoupons({ subtotal });
    return res.json({
      status: 'success',
      data: {
        coupons,
        current_subtotal: subtotal
      }
    });
  } catch (error) {
    console.error('Error fetching available coupons:', error.message);
    return sendCartError(res, error);
  }
}

/**
 * Phase 1 Enterprise Cart APIs:
 * 1. GET /api/v1/cart/items - Get cart items with seller grouping
 * 2. POST /api/v1/cart/items/bulk - Add or update multiple cart items atomically
 * 3. POST /api/v1/cart/items/merge - Merge guest cart into authenticated cart
 * 4. DELETE /api/v1/cart/items - Clear entire cart
 * 5. POST /api/v1/cart/validate-stock - Pre-checkout real-time warehouse inventory check
 * 6. POST /api/v1/cart/estimate-delivery - Estimate delivery charges per seller based on pincode
 */

// 1. GET /api/v1/cart/items: Get cart items with seller grouping
async function getGroupedItems(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };
    const grouped = await cartService.getGroupedCartItems(cart.id, effectiveOwnership);

    res.setHeader('X-Session-Token', cart.session_token);
    return res.json({
      status: 'success',
      data: {
        cart_id: cart.id,
        session_token: cart.session_token,
        items: grouped.items,
        sellers: grouped.sellers,
        summary: grouped.summary
      }
    });
  } catch (error) {
    console.error('Error fetching grouped cart items:', error.message);
    return sendCartError(res, error);
  }
}

// 2. POST /api/v1/cart/items/bulk: Add or update multiple cart items atomically
async function bulkAddItems(req, res) {
  try {
    const { items } = req.body || {};
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'items array is required and must contain at least one item { listing_id, quantity }'
      });
    }

    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };

    const updated = await cartService.bulkAddOrUpdateItems(cart.id, items, effectiveOwnership);
    const grouped = await cartService.getGroupedCartItems(cart.id, effectiveOwnership);

    res.setHeader('X-Session-Token', cart.session_token);
    return res.status(201).json({
      status: 'success',
      message: `${updated.length} items added/updated in cart`,
      data: {
        cart_id: cart.id,
        updated_count: updated.length,
        items: grouped.items,
        sellers: grouped.sellers,
        summary: grouped.summary
      }
    });
  } catch (error) {
    console.error('Error in bulk add items:', error.message);
    return sendCartError(res, error);
  }
}

// 3. POST /api/v1/cart/items/merge: Merge guest cart into authenticated cart
async function mergeGuestCartItems(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const rawGuestToken = req.body?.guest_session_token || sessionToken;
    const guestToken =
      typeof rawGuestToken === 'string' && rawGuestToken.trim() !== ''
        ? rawGuestToken.trim()
        : null;

    if (!customerId) {
      return res.status(401).json({
        status: 'error',
        code: 'AUTH_REQUIRED',
        message: 'Authentication required to merge a guest cart into an account'
      });
    }

    if (!guestToken) {
      return res.status(400).json({
        status: 'error',
        message: 'session_token or guest_session_token is required to merge guest cart'
      });
    }

    const ownership = { customerId, sessionToken: guestToken };
    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };
    const grouped = await cartService.getGroupedCartItems(cart.id, effectiveOwnership);

    await cartService.recordCartEvent({
      cartId: cart.id,
      customerId,
      action: 'MERGE_GUEST_CART',
      payload: { guestToken, itemsCount: grouped.items.length }
    });

    res.setHeader('X-Session-Token', cart.session_token);
    return res.json({
      status: 'success',
      message: 'Guest cart items successfully merged into your customer account',
      data: {
        cart_id: cart.id,
        customer_id: customerId,
        session_token: cart.session_token,
        items: grouped.items,
        sellers: grouped.sellers,
        summary: grouped.summary
      }
    });
  } catch (error) {
    console.error('Error merging guest cart:', error.message);
    return sendCartError(res, error);
  }
}

// 4. DELETE /api/v1/cart/items: Clear entire cart
async function clearCartItems(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const cart = await cartService.getOrCreateCart(ownership);
    const effectiveOwnership = { customerId, sessionToken: cart.session_token };

    await cartService.clearCart(cart.id, effectiveOwnership);

    return res.json({
      status: 'success',
      message: 'All items removed from cart successfully',
      data: {
        cart_id: cart.id,
        items: [],
        sellers: [],
        summary: {
          total_items: 0,
          total_unique_items: 0,
          subtotal: 0,
          total_delivery_fee: 0,
          grand_total: 0
        }
      }
    });
  } catch (error) {
    console.error('Error clearing cart:', error.message);
    return sendCartError(res, error);
  }
}

// 5. POST /api/v1/cart/validate-stock: Pre-checkout real-time warehouse inventory check
async function validateStock(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const cartId = req.body?.cart_id || req.query?.cart_id;
    let targetCartId = cartId;
    let effectiveOwnership = ownership;

    if (!targetCartId) {
      const cart = await cartService.getOrCreateCart(ownership);
      targetCartId = cart.id;
      effectiveOwnership = { customerId, sessionToken: cart.session_token };
    } else {
      if (!requireCartIdentity(customerId, sessionToken, res)) return;
      const ownedCart = await cartService.assertCartOwnership(targetCartId, ownership);
      targetCartId = ownedCart.id;
    }

    const validation = await cartService.validateCartInventory(targetCartId, effectiveOwnership);

    await cartService.recordCartEvent({
      cartId: targetCartId,
      customerId,
      action: 'VALIDATE_STOCK',
      payload: { isValid: validation.is_valid, issuesCount: validation.issues_count }
    });

    return res.json({
      status: 'success',
      data: validation
    });
  } catch (error) {
    console.error('Error validating cart stock:', error.message);
    return sendCartError(res, error);
  }
}

// 6. POST /api/v1/cart/estimate-delivery: Estimate delivery charges per seller based on pincode
async function estimateDeliveryCharges(req, res) {
  try {
    const { customerId, sessionToken } = resolveSession(req);
    const ownership = { customerId, sessionToken };
    const body = req.body || {};
    const pincode = body.pincode || req.query?.pincode;
    const deliverySpeed = body.delivery_speed || req.query?.delivery_speed || body.deliverySpeed || body.speed || 'STANDARD';

    if (!pincode) {
      return res.status(400).json({
        status: 'error',
        message: 'A 6-digit destination pincode is required to estimate delivery charges'
      });
    }

    let targetCartId = body.cart_id || req.query?.cart_id;
    let effectiveOwnership = ownership;
    if (!targetCartId) {
      const cart = await cartService.getOrCreateCart(ownership);
      targetCartId = cart.id;
      effectiveOwnership = { customerId, sessionToken: cart.session_token };
    } else {
      if (!requireCartIdentity(customerId, sessionToken, res)) return;
      const ownedCart = await cartService.assertCartOwnership(targetCartId, ownership);
      targetCartId = ownedCart.id;
    }

    const estimate = await cartService.estimateDelivery(targetCartId, { pincode, deliverySpeed }, effectiveOwnership);

    return res.json({
      status: 'success',
      data: estimate
    });
  } catch (error) {
    console.error('Error estimating delivery:', error.message);
    return sendCartError(res, error);
  }
}

module.exports = {
  getCart,
  addItem,
  updateItem,
  removeItem,
  validateCart,
  getCartSummary,
  applyCoupon,
  removeCoupon,
  getAvailableCoupons,
  mergeCart,
  // Phase 1 Enterprise Cart Handlers
  getGroupedItems,
  bulkAddItems,
  mergeGuestCartItems,
  clearCartItems,
  validateStock,
  estimateDeliveryCharges
};
