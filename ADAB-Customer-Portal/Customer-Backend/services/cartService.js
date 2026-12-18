const pool = require('../db');

/**
 * Service handling shopping cart database operations
 * Maps to existing tables: carts, cart_items, seller_listings, stores
 */

function normalizeDeliverySpeed(speed) {
  if (!speed) return 'STANDARD';
  const s = String(speed).toLowerCase();
  if (s.includes('standard') || s.includes('std')) return 'STANDARD';
  if (s.includes('same')) return 'SAME_DAY';
  if (s.includes('pickup') || s.includes('store')) return 'STORE_PICKUP';
  if (s.includes('express') || s.includes('fast') || s.includes('30m')) return 'EXPRESS_30M';
  return 'STANDARD';
}

const crypto = require('crypto');
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function createHttpError(statusCode, message, code) {
  const err = new Error(message);
  err.statusCode = statusCode;
  if (code) err.code = code;
  return err;
}

/**
 * Verifies that the caller (authenticated customer via verified JWT, or guest via session token)
 * owns the given cart row. Throws 404 if missing or 403 on ownership mismatch.
 */
function verifyCartOwnership(cart, { customerId = null, sessionToken = null } = {}) {
  if (!cart) {
    throw createHttpError(404, 'Cart not found', 'CART_NOT_FOUND');
  }

  const validCustomerId =
    typeof customerId === 'string' && UUID_REGEX.test(customerId.trim())
      ? customerId.trim().toLowerCase()
      : null;

  if (validCustomerId) {
    const ownerId = cart.customer_id ? String(cart.customer_id).trim().toLowerCase() : null;
    if (!ownerId || ownerId !== validCustomerId) {
      throw createHttpError(403, 'Access denied. You do not have permission to access this cart.', 'FORBIDDEN');
    }
    return cart;
  }

  // Guest caller: cart MUST be unowned (customer_id IS NULL) and match the exact session token
  const cleanToken = typeof sessionToken === 'string' && sessionToken.trim() !== '' ? sessionToken.trim() : null;
  if (!cleanToken || cart.customer_id !== null && cart.customer_id !== undefined || cart.session_token !== cleanToken) {
    throw createHttpError(403, 'Access denied. You do not have permission to access this cart.', 'FORBIDDEN');
  }

  return cart;
}

/**
 * Loads a cart by ID and enforces ownership before returning it.
 */
async function assertCartOwnership(cartId, ownership = {}) {
  if (!cartId || typeof cartId !== 'string' || !UUID_REGEX.test(cartId.trim())) {
    throw createHttpError(400, 'Invalid cart ID format.', 'INVALID_CART_ID');
  }
  const res = await pool.query('SELECT * FROM carts WHERE id = $1 LIMIT 1', [cartId.trim()]);
  if (res.rows.length === 0) {
    throw createHttpError(404, 'Cart not found', 'CART_NOT_FOUND');
  }
  return verifyCartOwnership(res.rows[0], ownership);
}

// Helper to find, create, or merge a cart for a customer or session token across devices & browsers
async function getOrCreateCart({ customerId, sessionToken }) {
  const validCustomerId = customerId && UUID_REGEX.test(customerId) ? customerId : null;

  // Case A: Customer is authenticated / validCustomerId provided
  if (validCustomerId) {
    // 1. Fetch all carts belonging to this customer, newest first
    const custRes = await pool.query(
      `SELECT * FROM carts WHERE customer_id = $1 ORDER BY updated_at DESC`,
      [validCustomerId]
    );

    let primaryCart = custRes.rows[0] || null;

    // Consolidate/merge any duplicate carts for this customer into the primaryCart
    if (custRes.rows.length > 1) {
      for (let i = 1; i < custRes.rows.length; i++) {
        const secondaryCart = custRes.rows[i];
        const secItems = await pool.query(`SELECT * FROM cart_items WHERE cart_id = $1`, [secondaryCart.id]);
        for (const item of secItems.rows) {
          const existInCust = await pool.query(
            `SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND listing_id = $2`,
            [primaryCart.id, item.listing_id]
          );
          if (existInCust.rows.length > 0) {
            await pool.query(
              `UPDATE cart_items SET quantity = quantity + $1 WHERE id = $2`,
              [Number(item.quantity), existInCust.rows[0].id]
            );
            await pool.query(`DELETE FROM cart_items WHERE id = $1`, [item.id]);
          } else {
            await pool.query(
              `UPDATE cart_items SET cart_id = $1 WHERE id = $2`,
              [primaryCart.id, item.id]
            );
          }
        }
        await pool.query(`DELETE FROM carts WHERE id = $1`, [secondaryCart.id]);
      }
      await pool.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [primaryCart.id]);
    }

    // 2. If a sessionToken was provided on this browser/device, check if there is an unattached guest cart
    if (sessionToken) {
      const guestRes = await pool.query(
        `SELECT * FROM carts WHERE session_token = $1 AND customer_id IS NULL LIMIT 1`,
        [sessionToken]
      );
      const guestCart = guestRes.rows[0] || null;

      if (primaryCart && guestCart && primaryCart.id !== guestCart.id) {
        // Merge guest cart items into customer's primary cart
        const guestItems = await pool.query(`SELECT * FROM cart_items WHERE cart_id = $1`, [guestCart.id]);
        for (const gi of guestItems.rows) {
          const existInCust = await pool.query(
            `SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND listing_id = $2`,
            [primaryCart.id, gi.listing_id]
          );
          if (existInCust.rows.length > 0) {
            await pool.query(
              `UPDATE cart_items SET quantity = quantity + $1 WHERE id = $2`,
              [Number(gi.quantity), existInCust.rows[0].id]
            );
            await pool.query(`DELETE FROM cart_items WHERE id = $1`, [gi.id]);
          } else {
            await pool.query(
              `UPDATE cart_items SET cart_id = $1 WHERE id = $2`,
              [primaryCart.id, gi.id]
            );
          }
        }
        // Delete empty guest cart
        await pool.query(`DELETE FROM carts WHERE id = $1`, [guestCart.id]);
        await pool.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [primaryCart.id]);
      } else if (!primaryCart && guestCart) {
        // Claim guest cart for this customer (guarded so only unowned carts can be claimed)
        const claimRes = await pool.query(
          `UPDATE carts SET customer_id = $1, updated_at = NOW() WHERE id = $2 AND customer_id IS NULL RETURNING *`,
          [validCustomerId, guestCart.id]
        );
        if (claimRes.rows.length > 0) {
          primaryCart = claimRes.rows[0];
        }
      }
    }

    // 3. If primaryCart exists, bind session_token only if no other customer cart owns it
    if (primaryCart) {
      if (sessionToken && primaryCart.session_token !== sessionToken) {
        const conflictRes = await pool.query(
          `SELECT id FROM carts WHERE session_token = $1 AND id <> $2 AND customer_id IS NOT NULL LIMIT 1`,
          [sessionToken, primaryCart.id]
        );
        if (conflictRes.rows.length === 0) {
          await pool.query(
            `UPDATE carts SET session_token = $1, updated_at = NOW() WHERE id = $2`,
            [sessionToken, primaryCart.id]
          );
          primaryCart.session_token = sessionToken;
        }
      }
      return primaryCart;
    }
  }

  // Case B: Only sessionToken provided (guest browsing) - ONLY return unattached guest carts
  if (sessionToken) {
    const res = await pool.query(
      `SELECT * FROM carts WHERE session_token = $1 AND customer_id IS NULL LIMIT 1`,
      [sessionToken]
    );
    if (res.rows.length > 0) return res.rows[0];
  }

  // Case C: Create brand-new persistent cart if none exists
  // Never assign a guest cart a session_token already bound to an authenticated customer's cart
  let token = sessionToken || `session_${crypto.randomUUID()}`;
  if (!validCustomerId && sessionToken) {
    const ownedCheck = await pool.query(
      `SELECT id FROM carts WHERE session_token = $1 AND customer_id IS NOT NULL LIMIT 1`,
      [sessionToken]
    );
    if (ownedCheck.rows.length > 0) {
      token = `session_${crypto.randomUUID()}`;
    }
  }
  const insertRes = await pool.query(
    `INSERT INTO carts (customer_id, session_token, delivery_speed, updated_at)
     VALUES ($1, $2, 'STANDARD', NOW())
     RETURNING *`,
    [validCustomerId || null, token]
  );
  return insertRes.rows[0];

}

// Fetch all items in a cart with product, store, and inventory details
async function getCartItems(cartId, ownership = null) {
  if (ownership) {
    await assertCartOwnership(cartId, ownership);
  }
  const query = `
    SELECT 
      ci.id AS cart_item_id,
      ci.id,
      ci.cart_id,
      ci.listing_id,
      ci.quantity,
      ci.added_at,
      sl.title AS product_name,
      sl.title AS name,
      sl.sell_price,
      sl.sell_price AS price,
      sl.mrp,
      sl.unit,
      sl.sku,
      sl.is_active,
      sl.approval_status,
      sl.stock_qty,
      'Tomorrow, by 10 AM' as delivery_estimate,
      '7 Days Returnable' as return_policy,
      sl.store_id,
      s.store_name,
      s.store_name AS store,
      s.category AS store_category,
      s.rating AS store_rating,
      s.address_line AS store_address,
      sl.original_listing_id,
      sl.manufacturer_product_id,
      CASE 
        WHEN sl.original_listing_id IS NOT NULL OR sl.manufacturer_product_id IS NOT NULL OR pp.id IS NOT NULL THEN true
        ELSE false
      END as is_reseller_product,
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as original_seller_name,
      COALESCE(orig_st.id, pp_st.id) as original_store_id,
      COALESCE(orig_st.city, pp_st.city, mfg_u.city) as original_seller_city,
      COALESCE(orig_sl.brand_tag, mfg_p.product_name) as original_brand,
      inv.available_quantity,
      inv.stock_quantity,
      COALESCE(
        CASE WHEN inv.available_quantity IS NOT NULL AND inv.available_quantity > 0 THEN inv.available_quantity ELSE NULL END,
        sl.stock_qty,
        inv.available_quantity,
        0
      ) AS effective_stock,
      ROUND(ci.quantity * sl.sell_price, 2) AS item_subtotal
    FROM cart_items ci
    JOIN seller_listings sl ON ci.listing_id = sl.id
    LEFT JOIN stores s ON sl.store_id = s.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    LEFT JOIN inventory inv ON inv.listing_id = sl.id
    WHERE ci.cart_id = $1
    ORDER BY ci.added_at ASC
  `;
  const res = await pool.query(query, [cartId]);
  return res.rows;
}

// Add item to cart or increment quantity if already exists with live stock checks
async function addItemToCart(cartId, listingId, quantity = 1, ownership = null) {
  if (ownership) {
    await assertCartOwnership(cartId, ownership);
  }
  // Validate listing exists and fetch live stock from seller_listings + inventory
  const listingRes = await pool.query(
    `SELECT sl.id, sl.title, sl.sell_price, sl.mrp, sl.stock_qty, sl.is_active, sl.approval_status,
            inv.available_quantity, inv.stock_quantity
     FROM seller_listings sl
     LEFT JOIN inventory inv ON inv.listing_id = sl.id
     WHERE sl.id = $1`,
    [listingId]
  );

  if (listingRes.rows.length === 0) {
    throw new Error('Product listing not found');
  }

  const listing = listingRes.rows[0];
  if (listing.is_active === false) {
    throw new Error(`Product "${listing.title}" is currently unavailable`);
  }
  if (listing.approval_status && !['APPROVED', 'PUBLISHED'].includes(listing.approval_status)) {
    throw new Error(`Product "${listing.title}" is not available for purchase`);
  }

  // Determine available stock prioritizing inventory available_quantity, then listing stock_qty
  const availableStock = listing.available_quantity !== null && Number(listing.available_quantity) > 0
    ? Number(listing.available_quantity)
    : (listing.stock_qty !== null ? Number(listing.stock_qty) : (listing.available_quantity !== null ? Number(listing.available_quantity) : 999));

  if (availableStock <= 0) {
    throw new Error(`Product "${listing.title}" is out of stock`);
  }

  const existing = await pool.query(
    `SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND listing_id = $2`,
    [cartId, listingId]
  );

  if (existing.rows.length > 0) {
    const newQty = Number(existing.rows[0].quantity) + Number(quantity);
    if (newQty > availableStock) {
      throw new Error(`Cannot add ${quantity} more units. Only ${availableStock} units available in stock (${existing.rows[0].quantity} already in cart)`);
    }

    const updateRes = await pool.query(
      `UPDATE cart_items SET quantity = $1 WHERE id = $2 RETURNING *`,
      [newQty, existing.rows[0].id]
    );
    await pool.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [cartId]);
    return updateRes.rows[0];
  } else {
    if (Number(quantity) > availableStock) {
      throw new Error(`Only ${availableStock} units available in stock`);
    }

    const insertRes = await pool.query(
      `INSERT INTO cart_items (cart_id, listing_id, quantity, added_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING *`,
      [cartId, listingId, quantity]
    );
    await pool.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [cartId]);
    return insertRes.rows[0];
  }
}

// Update specific cart item quantity or apply delta (+1, -1); auto-delete if quantity <= 0
async function updateCartItemQuantity(cartItemId, { quantity, delta }, ownership = null) {
  const existing = await pool.query(
    `SELECT ci.*, c.customer_id AS cart_customer_id, c.session_token AS cart_session_token
     FROM cart_items ci
     JOIN carts c ON c.id = ci.cart_id
     WHERE ci.id = $1`,
    [cartItemId]
  );
  if (existing.rows.length === 0) {
    throw createHttpError(404, 'Cart item not found', 'CART_ITEM_NOT_FOUND');
  }

  if (ownership) {
    verifyCartOwnership(
      {
        id: existing.rows[0].cart_id,
        customer_id: existing.rows[0].cart_customer_id,
        session_token: existing.rows[0].cart_session_token
      },
      ownership
    );
  }

  let newQty;
  if (quantity !== undefined) {
    newQty = Number(quantity);
  } else if (delta !== undefined) {
    newQty = Number(existing.rows[0].quantity) + Number(delta);
  } else {
    throw new Error('Either quantity or delta must be provided');
  }

  // Auto-delete item if quantity drops to 0 or below
  if (newQty <= 0) {
    await removeCartItem(cartItemId, ownership);
    return {
      id: cartItemId,
      cart_id: existing.rows[0].cart_id,
      listing_id: existing.rows[0].listing_id,
      quantity: 0,
      removed: true
    };
  }

  // Validate stock boundary against live seller_listings / inventory
  const listingRes = await pool.query(
    `SELECT sl.id, sl.title, sl.stock_qty, sl.is_active,
            inv.available_quantity
     FROM seller_listings sl
     LEFT JOIN inventory inv ON inv.listing_id = sl.id
     WHERE sl.id = $1`,
    [existing.rows[0].listing_id]
  );

  if (listingRes.rows.length > 0) {
    const listing = listingRes.rows[0];
    const availableStock = listing.available_quantity !== null && Number(listing.available_quantity) > 0
      ? Number(listing.available_quantity)
      : (listing.stock_qty !== null ? Number(listing.stock_qty) : (listing.available_quantity !== null ? Number(listing.available_quantity) : 999));

    if (newQty > availableStock) {
      throw new Error(`Cannot update quantity to ${newQty}. Only ${availableStock} units available in stock`);
    }
  }

  const res = await pool.query(
    `UPDATE cart_items SET quantity = $1 WHERE id = $2 RETURNING *`,
    [newQty, cartItemId]
  );
  await pool.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [existing.rows[0].cart_id]);
  return res.rows[0];
}

// Remove item from cart
async function removeCartItem(cartItemId, ownership = null) {
  const existing = await pool.query(
    `SELECT ci.*, c.customer_id AS cart_customer_id, c.session_token AS cart_session_token
     FROM cart_items ci
     JOIN carts c ON c.id = ci.cart_id
     WHERE ci.id = $1`,
    [cartItemId]
  );
  if (existing.rows.length === 0) {
    throw createHttpError(404, 'Cart item not found', 'CART_ITEM_NOT_FOUND');
  }

  if (ownership) {
    verifyCartOwnership(
      {
        id: existing.rows[0].cart_id,
        customer_id: existing.rows[0].cart_customer_id,
        session_token: existing.rows[0].cart_session_token
      },
      ownership
    );
  }

  const res = await pool.query(
    `DELETE FROM cart_items WHERE id = $1 AND cart_id = $2 RETURNING *`,
    [cartItemId, existing.rows[0].cart_id]
  );
  if (res.rows.length === 0) {
    throw createHttpError(404, 'Cart item not found', 'CART_ITEM_NOT_FOUND');
  }
  await pool.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [res.rows[0].cart_id]);
  return {
    ...res.rows[0],
    removed: true
  };
}

// Apply coupon to cart
async function applyCartCoupon(cartId, couponCode, ownership = null) {
  if (ownership) {
    await assertCartOwnership(cartId, ownership);
  }
  const res = await pool.query(
    `UPDATE carts SET coupon_code = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [couponCode, cartId]
  );
  return res.rows[0];
}

// Remove coupon from cart
async function removeCartCoupon(cartId, ownership = null) {
  if (ownership) {
    await assertCartOwnership(cartId, ownership);
  }
  const res = await pool.query(
    `UPDATE carts SET coupon_code = NULL, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [cartId]
  );
  return res.rows[0];
}

// Record an event in cart_events for audit and recovery
async function recordCartEvent({ cartId, customerId, action, payload = {} }) {
  try {
    await pool.query(
      `INSERT INTO cart_events (cart_id, user_id, action, payload, created_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [cartId || null, customerId || null, action, JSON.stringify(payload || {})]
    );
  } catch (err) {
    console.warn('[cart_events] Failed to record cart event:', err.message);
  }
}

// Fetch cart items organized and grouped by seller/store with seller subtotals and free delivery status
async function getGroupedCartItems(cartId, ownership = null) {
  const items = await getCartItems(cartId, ownership);
  const sellerMap = new Map();

  for (const item of items) {
    const storeId = item.store_id || 'direct_seller';
    if (!sellerMap.has(storeId)) {
      sellerMap.set(storeId, {
        seller_id: storeId,
        store_id: storeId,
        store_name: item.store_name || 'ADAB Marketplace Verified Seller',
        store_category: item.store_category || 'General',
        store_rating: item.store_rating || '4.8',
        store_address: item.store_address || '',
        items: [],
        subtotal: 0,
        item_count: 0,
        total_quantity: 0,
        free_delivery_threshold: 499,
        delivery_fee: 29,
        is_free_delivery: false,
        amount_needed_for_free_delivery: 499
      });
    }

    const seller = sellerMap.get(storeId);
    seller.items.push(item);
    const itemSub = Number(item.item_subtotal || (Number(item.sell_price) * Number(item.quantity)));
    seller.subtotal = Number((seller.subtotal + itemSub).toFixed(2));
    seller.item_count += 1;
    seller.total_quantity += Number(item.quantity);
  }

  const sellers = Array.from(sellerMap.values()).map((s) => {
    s.is_free_delivery = s.subtotal >= s.free_delivery_threshold;
    s.delivery_fee = s.is_free_delivery ? 0 : 29;
    s.amount_needed_for_free_delivery = Math.max(0, Number((s.free_delivery_threshold - s.subtotal).toFixed(2)));
    return s;
  });

  const subtotal = Number(sellers.reduce((sum, s) => sum + s.subtotal, 0).toFixed(2));
  const total_delivery_fee = Number(sellers.reduce((sum, s) => sum + s.delivery_fee, 0).toFixed(2));
  const total_items = items.reduce((sum, it) => sum + Number(it.quantity), 0);
  const grand_total = Number((subtotal + total_delivery_fee).toFixed(2));

  return {
    items,
    sellers,
    summary: {
      total_items,
      total_unique_items: items.length,
      subtotal,
      total_delivery_fee,
      grand_total
    }
  };
}

// Bulk add or update multiple cart items atomically in a transaction
async function bulkAddOrUpdateItems(cartId, itemsList, sessionContext = {}) {
  if (!Array.isArray(itemsList) || itemsList.length === 0) {
    throw new Error('items array is required and must not be empty');
  }
  if (sessionContext && (sessionContext.customerId !== undefined || sessionContext.sessionToken !== undefined)) {
    await assertCartOwnership(cartId, sessionContext);
  }

  const results = [];
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const it of itemsList) {
      const listingId = it.listing_id || it.id;
      const quantity = Number(it.quantity || 1);
      if (!listingId || quantity <= 0) continue;

      const listingRes = await client.query(
        `SELECT sl.id, sl.title, sl.sell_price, sl.mrp, sl.stock_qty, sl.is_active, sl.approval_status,
                inv.available_quantity, inv.stock_quantity
         FROM seller_listings sl
         LEFT JOIN inventory inv ON inv.listing_id = sl.id
         WHERE sl.id = $1`,
        [listingId]
      );

      if (listingRes.rows.length === 0) continue;

      const listing = listingRes.rows[0];
      const availableStock = listing.available_quantity !== null && Number(listing.available_quantity) > 0
        ? Number(listing.available_quantity)
        : (listing.stock_qty !== null ? Number(listing.stock_qty) : (listing.available_quantity !== null ? Number(listing.available_quantity) : 999));

      const existing = await client.query(
        `SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND listing_id = $2`,
        [cartId, listingId]
      );

      if (existing.rows.length > 0) {
        const targetQty = it.replace ? quantity : (Number(existing.rows[0].quantity) + quantity);
        const cappedQty = Math.max(1, Math.min(targetQty, availableStock > 0 ? availableStock : targetQty));
        const upd = await client.query(
          `UPDATE cart_items SET quantity = $1 WHERE id = $2 RETURNING *`,
          [cappedQty, existing.rows[0].id]
        );
        results.push(upd.rows[0]);
      } else {
        const cappedQty = Math.max(1, Math.min(quantity, availableStock > 0 ? availableStock : quantity));
        const ins = await client.query(
          `INSERT INTO cart_items (cart_id, listing_id, quantity, added_at)
           VALUES ($1, $2, $3, NOW())
           RETURNING *`,
          [cartId, listingId, cappedQty]
        );
        results.push(ins.rows[0]);
      }
    }

    await client.query(`UPDATE carts SET updated_at = NOW() WHERE id = $1`, [cartId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await recordCartEvent({
    cartId,
    customerId: sessionContext.customerId,
    action: 'BULK_ADD_ITEMS',
    payload: { itemCount: itemsList.length, updatedCount: results.length }
  });

  return results;
}

// Clear all items in a cart and reset coupon
async function clearCart(cartId, sessionContext = {}) {
  if (sessionContext && (sessionContext.customerId !== undefined || sessionContext.sessionToken !== undefined)) {
    await assertCartOwnership(cartId, sessionContext);
  }
  await pool.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cartId]);
  await pool.query(`UPDATE carts SET coupon_code = NULL, updated_at = NOW() WHERE id = $1`, [cartId]);

  await recordCartEvent({
    cartId,
    customerId: sessionContext.customerId,
    action: 'CLEAR_CART',
    payload: { cartId }
  });

  return { cart_id: cartId, cleared: true };
}

// Pre-checkout stock validation: checks live available quantity vs cart quantity
async function validateCartInventory(cartId, ownership = null) {
  const items = await getCartItems(cartId, ownership);
  const issues = [];
  const adjustedItems = [];

  for (const it of items) {
    const reqQty = Number(it.quantity);
    const availQty = it.available_quantity !== null && Number(it.available_quantity) >= 0
      ? Number(it.available_quantity)
      : (it.stock_qty !== null ? Number(it.stock_qty) : 999);

    if (availQty <= 0) {
      issues.push({
        listing_id: it.listing_id,
        product_name: it.product_name,
        requested_quantity: reqQty,
        available_quantity: 0,
        status: 'OUT_OF_STOCK',
        message: `"${it.product_name}" is currently out of stock`
      });
      adjustedItems.push({
        ...it,
        adjusted_quantity: 0,
        status: 'OUT_OF_STOCK'
      });
    } else if (availQty < reqQty) {
      issues.push({
        listing_id: it.listing_id,
        product_name: it.product_name,
        requested_quantity: reqQty,
        available_quantity: availQty,
        status: 'INSUFFICIENT_STOCK',
        message: `Only ${availQty} units available for "${it.product_name}"`
      });
      adjustedItems.push({
        ...it,
        adjusted_quantity: availQty,
        status: 'INSUFFICIENT_STOCK'
      });
    } else {
      adjustedItems.push({
        ...it,
        adjusted_quantity: reqQty,
        status: 'AVAILABLE'
      });
    }
  }

  const isValid = issues.length === 0;

  return {
    is_valid: isValid,
    has_issues: !isValid,
    total_items: items.length,
    issues_count: issues.length,
    issues,
    adjusted_items: adjustedItems
  };
}

// Estimate delivery charges based on customer pincode and seller grouping
async function estimateDelivery(cartId, { pincode, deliverySpeed = 'STANDARD' }, ownership = null) {
  const cleanPin = String(pincode || '').trim();
  const isValidPincode = /^\d{6}$/.test(cleanPin);

  const grouped = await getGroupedCartItems(cartId, ownership);
  const normalizedSpeed = normalizeDeliverySpeed(deliverySpeed);

  let baseFee = 29;
  let threshold = 499;
  let etaText = 'Delivering within 2-3 business days';

  if (normalizedSpeed === 'EXPRESS_30M') {
    baseFee = 49;
    threshold = 799;
    etaText = 'Delivering in 30-45 minutes';
  } else if (normalizedSpeed === 'SAME_DAY') {
    baseFee = 39;
    threshold = 599;
    etaText = 'Delivering Today by 9:00 PM';
  }

  const sellerEstimates = grouped.sellers.map((s) => {
    const isFree = s.subtotal >= threshold;
    const fee = isFree ? 0 : baseFee;
    return {
      seller_id: s.seller_id,
      store_name: s.store_name,
      subtotal: s.subtotal,
      delivery_fee: fee,
      free_delivery_threshold: threshold,
      eligible_for_free_delivery: isFree,
      amount_needed_for_free_delivery: Math.max(0, Number((threshold - s.subtotal).toFixed(2))),
      estimated_delivery: etaText
    };
  });

  const totalFee = sellerEstimates.reduce((sum, s) => sum + s.delivery_fee, 0);

  return {
    pincode: cleanPin,
    is_valid_pincode: isValidPincode,
    serviceable: isValidPincode,
    delivery_speed: normalizedSpeed,
    seller_estimates: sellerEstimates,
    total_delivery_fee: totalFee,
    subtotal: grouped.summary.subtotal,
    grand_total: Number((grouped.summary.subtotal + totalFee).toFixed(2))
  };
}

module.exports = {
  normalizeDeliverySpeed,
  verifyCartOwnership,
  assertCartOwnership,
  getOrCreateCart,
  getCartItems,
  getGroupedCartItems,
  addItemToCart,
  bulkAddOrUpdateItems,
  updateCartItemQuantity,
  removeCartItem,
  applyCartCoupon,
  removeCartCoupon,
  clearCart,
  validateCartInventory,
  estimateDelivery,
  recordCartEvent
};
