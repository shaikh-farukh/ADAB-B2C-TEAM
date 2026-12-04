const pool = require('../db');
const { resolveCustomerUserId } = require('./customerService');

/**
 * Return & Refund Service
 * Manages item-level customer returns and refund state tracking
 * utilizing canonical PostgreSQL tables:
 * - returns
 * - return_items
 * - return_status_history
 * - refunds
 * - refund_items
 */

/**
 * Submit item-level return request for an order
 */
async function createOrderReturn(orderId, { customerId, reason, items, evidence_url, refund_mode = 'ORIGINAL_PAYMENT' } = {}) {
  if (!orderId) {
    const err = new Error('Order ID is required');
    err.statusCode = 400;
    throw err;
  }
  if (!reason || !reason.trim()) {
    const err = new Error('Return reason is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = await resolveCustomerUserId(customerId);

  // 1. Verify order exists
  const orderRes = await pool.query(
    `SELECT * FROM orders WHERE id = $1 LIMIT 1`,
    [orderId]
  );
  if (orderRes.rows.length === 0) {
    const err = new Error(`Order #${orderId} not found`);
    err.statusCode = 404;
    throw err;
  }
  const order = orderRes.rows[0];

  // 2. Fetch existing order items and seller order
  const orderItemsRes = await pool.query(
    `SELECT oi.*, so.id as seller_order_id, so.store_id
     FROM order_items oi
     JOIN seller_orders so ON oi.seller_order_id = so.id
     WHERE so.parent_order_id = $1`,
    [orderId]
  );

  if (orderItemsRes.rows.length === 0) {
    const err = new Error(`No items found for order #${orderId}`);
    err.statusCode = 400;
    throw err;
  }

  const allOrderItems = orderItemsRes.rows;
  const primarySellerOrderId = allOrderItems[0].seller_order_id;

  // 3. Prepare items to return
  let itemsToReturn = [];
  let totalRefundAmount = 0;

  if (Array.isArray(items) && items.length > 0) {
    for (const reqItem of items) {
      const match = allOrderItems.find(
        oi => oi.id === reqItem.order_item_id || oi.listing_id === reqItem.listing_id
      );
      if (!match) {
        const err = new Error(`Order item #${reqItem.order_item_id || reqItem.listing_id} does not belong to order #${orderId}`);
        err.statusCode = 400;
        throw err;
      }

      const qty = parseInt(reqItem.quantity || 1, 10);
      if (qty <= 0 || qty > match.quantity) {
        const err = new Error(`Invalid return quantity for item "${match.product_name}". Maximum returnable is ${match.quantity}`);
        err.statusCode = 400;
        throw err;
      }

      const unitPrice = parseFloat(match.unit_price) || 0;
      const itemRefund = parseFloat((unitPrice * qty).toFixed(2));
      totalRefundAmount += itemRefund;

      itemsToReturn.push({
        order_item_id: match.id,
        quantity: qty,
        refund_amount: itemRefund,
        reason: (reqItem.reason || reason).trim(),
        item_condition: (reqItem.item_condition || 'SEALED').trim()
      });
    }
  } else {
    // If no specific item array passed, default to all items in the order
    for (const match of allOrderItems) {
      const qty = parseInt(match.quantity, 10) || 1;
      const unitPrice = parseFloat(match.unit_price) || 0;
      const itemRefund = parseFloat((unitPrice * qty).toFixed(2));
      totalRefundAmount += itemRefund;

      itemsToReturn.push({
        order_item_id: match.id,
        quantity: qty,
        refund_amount: itemRefund,
        reason: reason.trim(),
        item_condition: 'SEALED'
      });
    }
  }

  totalRefundAmount = parseFloat(totalRefundAmount.toFixed(2));

  // 4. Insert into returns table
  const insertReturnRes = await pool.query(
    `INSERT INTO returns (
      order_id, seller_order_id, customer_id, reason, status, refund_amount, requested_at
    ) VALUES ($1, $2, $3, $4, 'REQUESTED', $5, NOW())
    RETURNING *`,
    [order.id, primarySellerOrderId, userId, reason.trim(), totalRefundAmount]
  );
  const createdReturn = insertReturnRes.rows[0];

  // 5. Insert into return_items table
  const createdItems = [];
  for (const item of itemsToReturn) {
    const itemRes = await pool.query(
      `INSERT INTO return_items (
        return_id, order_item_id, quantity, refund_amount, reason, item_condition, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
      RETURNING *`,
      [
        createdReturn.id,
        item.order_item_id,
        item.quantity,
        item.refund_amount,
        item.reason,
        item.item_condition
      ]
    );
    createdItems.push(itemRes.rows[0]);
  }

  // 6. Record in return_status_history table
  const historyNotes = evidence_url
    ? `Return requested by customer. Reason: ${reason.trim()} | Evidence: ${evidence_url.trim()}`
    : `Return requested by customer. Reason: ${reason.trim()}`;

  const historyRes = await pool.query(
    `INSERT INTO return_status_history (
      return_id, previous_status, new_status, notes, changed_at
    ) VALUES ($1, 'NONE', 'REQUESTED', $2, NOW())
    RETURNING *`,
    [createdReturn.id, historyNotes]
  );

  // 7. Track initial refund state in refunds & refund_items tables
  const validRefundMode = ['ORIGINAL_PAYMENT', 'WALLET', 'CREDIT_OFFSET'].includes(refund_mode)
    ? refund_mode
    : 'ORIGINAL_PAYMENT';

  const refundRes = await pool.query(
    `INSERT INTO refunds (
      order_id, return_id, amount, refund_mode, status, created_at
    ) VALUES ($1, $2, $3, $4, 'INITIATED', NOW())
    RETURNING *`,
    [order.id, createdReturn.id, totalRefundAmount, validRefundMode]
  );
  const createdRefund = refundRes.rows[0];

  for (const item of createdItems) {
    await pool.query(
      `INSERT INTO refund_items (
        refund_id, order_item_id, amount
      ) VALUES ($1, $2, $3)`,
      [createdRefund.id, item.order_item_id, item.refund_amount]
    );
  }

  // 8. Generate customer notification
  try {
    await pool.query(
      `INSERT INTO notifications (
        user_id, title, message, type, is_read, action_url, created_at
      ) VALUES ($1, $2, $3, 'ORDER_STATUS', false, '/returns', NOW())`,
      [
        userId,
        `Return Requested: #${order.order_number}`,
        `Your return request for ₹${totalRefundAmount} has been registered and is under review.`,
      ]
    );
  } catch (notifErr) {
    console.warn('Non-blocking notification error on return creation:', notifErr.message);
  }

  return {
    ...createdReturn,
    items: createdItems,
    status_history: [historyRes.rows[0]],
    refund: createdRefund
  };
}

/**
 * List all return requests for the authenticated customer
 */
async function getCustomerReturns(customerId, { limit = 50, offset = 0 } = {}) {
  const userId = await resolveCustomerUserId(customerId);

  const returnsRes = await pool.query(
    `SELECT r.*, o.order_number, o.created_at as order_created_at,
            s.store_name, s.id as store_id
     FROM returns r
     JOIN orders o ON r.order_id = o.id
     LEFT JOIN seller_orders so ON r.seller_order_id = so.id
     LEFT JOIN stores s ON so.store_id = s.id
     WHERE r.customer_id = $1
     ORDER BY r.requested_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );

  const returns = [];
  for (const ret of returnsRes.rows) {
    const itemsRes = await pool.query(
      `SELECT ri.*, oi.product_name, oi.unit_price
       FROM return_items ri
       JOIN order_items oi ON ri.order_item_id = oi.id
       WHERE ri.return_id = $1`,
      [ret.id]
    );

    const refundRes = await pool.query(
      `SELECT * FROM refunds WHERE return_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [ret.id]
    );

    returns.push({
      ...ret,
      items: itemsRes.rows,
      refund: refundRes.rows[0] || null
    });
  }

  return returns;
}

/**
 * Get detailed return status and item breakdown by ID
 */
async function getReturnById(returnId, customerId) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = await resolveCustomerUserId(customerId);

  const returnRes = await pool.query(
    `SELECT r.*, o.order_number, o.created_at as order_created_at, o.delivery_address,
            s.store_name, s.id as store_id, s.phone as store_phone
     FROM returns r
     JOIN orders o ON r.order_id = o.id
     LEFT JOIN seller_orders so ON r.seller_order_id = so.id
     LEFT JOIN stores s ON so.store_id = s.id
     WHERE r.id = $1 AND r.customer_id = $2
     LIMIT 1`,
    [returnId, userId]
  );

  if (returnRes.rows.length === 0) {
    // Check if return exists globally for clear error message
    const existsRes = await pool.query(`SELECT id FROM returns WHERE id = $1`, [returnId]);
    if (existsRes.rows.length === 0) {
      const err = new Error(`Return #${returnId} not found`);
      err.statusCode = 404;
      throw err;
    } else {
      const err = new Error(`Unauthorized access to return #${returnId}`);
      err.statusCode = 403;
      throw err;
    }
  }

  const returnRecord = returnRes.rows[0];

  // Fetch return items
  const itemsRes = await pool.query(
    `SELECT ri.*, oi.product_name, oi.unit_price, oi.listing_id
     FROM return_items ri
     JOIN order_items oi ON ri.order_item_id = oi.id
     WHERE ri.return_id = $1`,
    [returnId]
  );

  // Fetch status history timeline
  const historyRes = await pool.query(
    `SELECT * FROM return_status_history
     WHERE return_id = $1
     ORDER BY changed_at ASC`,
    [returnId]
  );

  // Fetch refund tracking state
  const refundRes = await pool.query(
    `SELECT ref.*,
            (SELECT json_agg(rfi.*) FROM refund_items rfi WHERE rfi.refund_id = ref.id) as items
     FROM refunds ref
     WHERE ref.return_id = $1
     ORDER BY ref.created_at DESC
     LIMIT 1`,
    [returnId]
  );

  return {
    ...returnRecord,
    items: itemsRes.rows,
    status_history: historyRes.rows,
    refund: refundRes.rows[0] || null
  };
}

/**
 * Cancel an active return request
 */
async function cancelReturn(returnId, customerId) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = await resolveCustomerUserId(customerId);

  const returnRes = await pool.query(
    `SELECT * FROM returns WHERE id = $1 AND customer_id = $2 LIMIT 1`,
    [returnId, userId]
  );

  if (returnRes.rows.length === 0) {
    const err = new Error(`Return #${returnId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const currentReturn = returnRes.rows[0];

  // Disallow cancellation if already completed or picked up
  if (['COMPLETED', 'ITEM_PICKED'].includes(currentReturn.status)) {
    const err = new Error(`Cannot cancel return in '${currentReturn.status}' status`);
    err.statusCode = 400;
    throw err;
  }

  if (currentReturn.status === 'REJECTED') {
    return currentReturn; // Already cancelled/rejected
  }

  // Update return status to REJECTED with cancellation note
  const updateRes = await pool.query(
    `UPDATE returns
     SET status = 'REJECTED',
         rejection_reason = 'Cancelled by customer',
         resolved_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [returnId]
  );

  // Record in return_status_history
  await pool.query(
    `INSERT INTO return_status_history (
      return_id, previous_status, new_status, notes, changed_at
    ) VALUES ($1, $2, 'REJECTED', 'Cancelled by customer', NOW())`,
    [returnId, currentReturn.status]
  );

  // Update linked refund status to FAILED if pending
  await pool.query(
    `UPDATE refunds
     SET status = 'FAILED'
     WHERE return_id = $1 AND status = 'INITIATED'`,
    [returnId]
  );

  return updateRes.rows[0];
}

/**
 * Attach photo/document evidence URL to return request
 */
async function attachReturnEvidence(returnId, customerId, { evidence_url, notes = 'Evidence uploaded by customer' } = {}) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  if (!evidence_url || !evidence_url.trim()) {
    const err = new Error('evidence_url is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = await resolveCustomerUserId(customerId);

  const returnRes = await pool.query(
    `SELECT * FROM returns WHERE id = $1 AND customer_id = $2 LIMIT 1`,
    [returnId, userId]
  );

  if (returnRes.rows.length === 0) {
    const err = new Error(`Return #${returnId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const currentReturn = returnRes.rows[0];

  const evidenceNote = `Evidence URL: ${evidence_url.trim()} | Note: ${(notes || '').trim()}`;

  const historyRes = await pool.query(
    `INSERT INTO return_status_history (
      return_id, previous_status, new_status, notes, changed_at
    ) VALUES ($1, $2, $2, $3, NOW())
    RETURNING *`,
    [returnId, currentReturn.status, evidenceNote]
  );

  return {
    return_id: returnId,
    status: currentReturn.status,
    evidence_url: evidence_url.trim(),
    history_entry: historyRes.rows[0]
  };
}

/**
 * List all refund statuses for customer
 */
async function getCustomerRefunds(customerId, { limit = 50, offset = 0 } = {}) {
  const userId = await resolveCustomerUserId(customerId);

  const refundsRes = await pool.query(
    `SELECT ref.*, o.order_number, o.created_at as order_created_at,
            r.reason as return_reason, r.status as return_status
     FROM refunds ref
     JOIN orders o ON ref.order_id = o.id
     LEFT JOIN returns r ON ref.return_id = r.id
     WHERE o.customer_id = $1
     ORDER BY ref.created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );

  const refunds = [];
  for (const ref of refundsRes.rows) {
    const itemsRes = await pool.query(
      `SELECT rfi.*, oi.product_name, oi.unit_price, oi.quantity
       FROM refund_items rfi
       JOIN order_items oi ON rfi.order_item_id = oi.id
       WHERE rfi.refund_id = $1`,
      [ref.id]
    );

    refunds.push({
      ...ref,
      items: itemsRes.rows
    });
  }

  return refunds;
}

/**
 * Get specific refund details by ID (supports refund ID or return ID)
 */
async function getRefundById(refundId, customerId) {
  if (!refundId) {
    const err = new Error('Refund ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = customerId ? await resolveCustomerUserId(customerId) : null;

  const refundRes = await pool.query(
    `SELECT ref.*, o.order_number, o.created_at as order_created_at, o.payment_method,
            r.reason as return_reason, r.status as return_status, r.requested_at as return_requested_at,
            r.resolved_at as return_resolved_at, r.rejection_reason
     FROM refunds ref
     JOIN orders o ON ref.order_id = o.id
     LEFT JOIN returns r ON ref.return_id = r.id
     WHERE (ref.id = $1 OR ref.return_id = $1)
       AND (o.customer_id = $2 OR $2 IS NULL)
     ORDER BY ref.created_at DESC
     LIMIT 1`,
    [refundId, userId]
  );

  if (refundRes.rows.length === 0) {
    const existsRes = await pool.query(`SELECT id FROM refunds WHERE id = $1 OR return_id = $1`, [refundId]);
    if (existsRes.rows.length === 0) {
      const err = new Error(`Refund #${refundId} not found`);
      err.statusCode = 404;
      throw err;
    } else {
      const err = new Error(`Unauthorized access to refund #${refundId}`);
      err.statusCode = 403;
      throw err;
    }
  }

  const refund = refundRes.rows[0];

  const itemsRes = await pool.query(
    `SELECT rfi.*, oi.product_name, oi.unit_price, oi.quantity
     FROM refund_items rfi
     JOIN order_items oi ON rfi.order_item_id = oi.id
     WHERE rfi.refund_id = $1`,
    [refund.id]
  );

  let statusHistory = [];
  if (refund.return_id) {
    const historyRes = await pool.query(
      `SELECT * FROM return_status_history
       WHERE return_id = $1
       ORDER BY changed_at ASC`,
      [refund.return_id]
    );
    statusHistory = historyRes.rows;
  }

  return {
    ...refund,
    items: itemsRes.rows,
    status_history: statusHistory
  };
}

/**
 * Update return status by admin or seller with refund lifecycle synchronization
 * Allowed statuses: 'REQUESTED', 'APPROVED', 'ITEM_PICKED', 'COMPLETED', 'REJECTED'
 */
async function updateReturnStatus(returnId, newStatus, { notes, rejection_reason, gateway_refund_id } = {}) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  const validStatuses = ['REQUESTED', 'APPROVED', 'ITEM_PICKED', 'COMPLETED', 'REJECTED'];
  const normalizedStatus = (newStatus || '').toUpperCase().trim();
  if (!validStatuses.includes(normalizedStatus)) {
    const err = new Error(`Invalid return status "${newStatus}". Must be one of: ${validStatuses.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }

  // 1. Fetch current return and linked order
  const returnRes = await pool.query(
    `SELECT r.*, o.order_number, o.customer_id
     FROM returns r
     JOIN orders o ON r.order_id = o.id
     WHERE r.id = $1
     LIMIT 1`,
    [returnId]
  );

  if (returnRes.rows.length === 0) {
    const err = new Error(`Return #${returnId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const currentReturn = returnRes.rows[0];

  // 2. Idempotency guard: If already in target status, return existing detail
  if (currentReturn.status === normalizedStatus) {
    return getReturnById(returnId, currentReturn.customer_id);
  }

  const prevStatus = currentReturn.status;

  // 3. Status-specific updates and refund transitions
  if (normalizedStatus === 'APPROVED') {
    await pool.query(
      `UPDATE returns
       SET status = 'APPROVED'
       WHERE id = $1`,
      [returnId]
    );

    // Transition linked refund from INITIATED -> PROCESSED
    const gwRefundId = gateway_refund_id || `RFND-GW-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    await pool.query(
      `UPDATE refunds
       SET status = 'PROCESSED',
           processed_at = NOW(),
           gateway_refund_id = COALESCE($2, gateway_refund_id, $3)
       WHERE return_id = $1`,
      [returnId, gateway_refund_id, gwRefundId]
    );

    // Insert history
    const historyNotes = notes || 'Return request approved by seller/admin. Refund initiated.';
    await pool.query(
      `INSERT INTO return_status_history (
        return_id, previous_status, new_status, notes, changed_at
      ) VALUES ($1, $2, 'APPROVED', $3, NOW())`,
      [returnId, prevStatus, historyNotes]
    );

    // Customer Notification
    try {
      await pool.query(
        `INSERT INTO notifications (
          user_id, title, message, type, is_read, action_url, created_at
        ) VALUES ($1, $2, $3, 'ORDER_STATUS', false, '/returns', NOW())`,
        [
          currentReturn.customer_id,
          `Return Approved & Refund Processed: #${currentReturn.order_number}`,
          `Your return for ₹${currentReturn.refund_amount} has been approved. Refund of ₹${currentReturn.refund_amount} has been processed to your payment method.`
        ]
      );
    } catch (notifErr) {
      console.warn('Non-blocking notification error on return approval:', notifErr.message);
    }
  } else if (normalizedStatus === 'ITEM_PICKED') {
    await pool.query(
      `UPDATE returns
       SET status = 'ITEM_PICKED'
       WHERE id = $1`,
      [returnId]
    );

    const historyNotes = notes || 'Return package picked up by courier service.';
    await pool.query(
      `INSERT INTO return_status_history (
        return_id, previous_status, new_status, notes, changed_at
      ) VALUES ($1, $2, 'ITEM_PICKED', $3, NOW())`,
      [returnId, prevStatus, historyNotes]
    );

    try {
      await pool.query(
        `INSERT INTO notifications (
          user_id, title, message, type, is_read, action_url, created_at
        ) VALUES ($1, $2, $3, 'ORDER_STATUS', false, '/returns', NOW())`,
        [
          currentReturn.customer_id,
          `Return Item Picked Up: #${currentReturn.order_number}`,
          `Courier has picked up your returned item(s) for order #${currentReturn.order_number}.`
        ]
      );
    } catch (notifErr) {
      console.warn('Non-blocking notification error on item pickup:', notifErr.message);
    }
  } else if (normalizedStatus === 'COMPLETED') {
    await pool.query(
      `UPDATE returns
       SET status = 'COMPLETED',
           resolved_at = NOW()
       WHERE id = $1`,
      [returnId]
    );

    const gwRefundId = gateway_refund_id || `RFND-GW-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    await pool.query(
      `UPDATE refunds
       SET status = 'PROCESSED',
           processed_at = COALESCE(processed_at, NOW()),
           gateway_refund_id = COALESCE($2, gateway_refund_id, $3)
       WHERE return_id = $1`,
      [returnId, gateway_refund_id, gwRefundId]
    );

    const historyNotes = notes || 'Return inspection completed and return resolved.';
    await pool.query(
      `INSERT INTO return_status_history (
        return_id, previous_status, new_status, notes, changed_at
      ) VALUES ($1, $2, 'COMPLETED', $3, NOW())`,
      [returnId, prevStatus, historyNotes]
    );

    try {
      await pool.query(
        `INSERT INTO notifications (
          user_id, title, message, type, is_read, action_url, created_at
        ) VALUES ($1, $2, $3, 'ORDER_STATUS', false, '/returns', NOW())`,
        [
          currentReturn.customer_id,
          `Return Completed: #${currentReturn.order_number}`,
          `Your return for order #${currentReturn.order_number} has been fully completed and settled.`
        ]
      );
    } catch (notifErr) {
      console.warn('Non-blocking notification error on return completion:', notifErr.message);
    }
  } else if (normalizedStatus === 'REJECTED') {
    const reasonText = rejection_reason || notes || 'Return request rejected by seller/admin';
    await pool.query(
      `UPDATE returns
       SET status = 'REJECTED',
           rejection_reason = $2,
           resolved_at = NOW()
       WHERE id = $1`,
      [returnId, reasonText]
    );

    // Mark refund as FAILED if not already processed
    await pool.query(
      `UPDATE refunds
       SET status = 'FAILED'
       WHERE return_id = $1 AND status != 'PROCESSED'`,
      [returnId]
    );

    await pool.query(
      `INSERT INTO return_status_history (
        return_id, previous_status, new_status, notes, changed_at
      ) VALUES ($1, $2, 'REJECTED', $3, NOW())`,
      [returnId, prevStatus, reasonText]
    );

    try {
      await pool.query(
        `INSERT INTO notifications (
          user_id, title, message, type, is_read, action_url, created_at
        ) VALUES ($1, $2, $3, 'ORDER_STATUS', false, '/returns', NOW())`,
        [
          currentReturn.customer_id,
          `Return Request Rejected: #${currentReturn.order_number}`,
          `Your return request was rejected: ${reasonText}`
        ]
      );
    } catch (notifErr) {
      console.warn('Non-blocking notification error on return rejection:', notifErr.message);
    }
  } else if (normalizedStatus === 'REQUESTED') {
    await pool.query(
      `UPDATE returns
       SET status = 'REQUESTED',
           resolved_at = NULL,
           rejection_reason = NULL
       WHERE id = $1`,
      [returnId]
    );

    await pool.query(
      `UPDATE refunds
       SET status = 'INITIATED',
           processed_at = NULL
       WHERE return_id = $1`,
      [returnId]
    );

    await pool.query(
      `INSERT INTO return_status_history (
        return_id, previous_status, new_status, notes, changed_at
      ) VALUES ($1, $2, 'REQUESTED', $3, NOW())`,
      [returnId, prevStatus, notes || 'Return status reset to REQUESTED']
    );
  }

  return getReturnById(returnId, currentReturn.customer_id);
}

/**
 * Phase 5 Expansion: 1. Check Return Eligibility for an Order or Items
 * Evaluates return policy window (7 days), category hygiene restrictions, and delivered status
 */
async function checkReturnEligibility(orderId, customerId, requestedItems = []) {
  if (!orderId) {
    const err = new Error('Order ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = customerId ? await resolveCustomerUserId(customerId) : null;

  // 1. Fetch order details
  const orderRes = await pool.query(
    `SELECT * FROM orders WHERE id = $1 AND (customer_id = $2 OR $2 IS NULL) LIMIT 1`,
    [orderId, userId]
  );
  if (orderRes.rows.length === 0) {
    const err = new Error(`Order #${orderId} not found`);
    err.statusCode = 404;
    throw err;
  }
  const order = orderRes.rows[0];

  // 2. Fetch order items with listing return policy
  const itemsRes = await pool.query(
    `SELECT oi.*, sl.title as listing_title, sl.is_refundable, sl.return_window_days, sl.category_id
     FROM order_items oi
     LEFT JOIN seller_listings sl ON oi.listing_id = sl.id
     JOIN seller_orders so ON oi.seller_order_id = so.id
     WHERE so.parent_order_id = $1`,
    [orderId]
  );
  const orderItems = itemsRes.rows;

  // 3. Fetch any existing active returns on this order
  const existingReturnsRes = await pool.query(
    `SELECT ri.order_item_id, r.status as return_status
     FROM return_items ri
     JOIN returns r ON ri.return_id = r.id
     WHERE r.order_id = $1 AND r.status != 'CANCELLED'`,
    [orderId]
  );
  const activeReturnedItemIds = new Set(existingReturnsRes.rows.map(r => r.order_item_id));

  // 4. Calculate return window (7 days from delivery date or creation date if delivered)
  const isDelivered = ['DELIVERED', 'COMPLETED'].includes(String(order.order_status || order.status || '').toUpperCase());
  const deliveryDate = order.delivered_at || order.updated_at || order.created_at;
  const returnWindowDays = 7;
  const deliveryTime = new Date(deliveryDate).getTime();
  const windowExpiryTime = deliveryTime + returnWindowDays * 24 * 60 * 60 * 1000;
  const now = Date.now();
  const isWindowActive = now <= windowExpiryTime;
  const msRemaining = Math.max(0, windowExpiryTime - now);
  const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000));

  // Non-returnable categories (fresh/dairy/perishables per hygiene policy)
  const nonReturnableCategories = ['dairy', 'fresh', 'vegetables', 'fruits', 'frozen', 'bakery', 'meat', 'poultry'];

  let totalMaxRefund = 0;
  let eligibleCount = 0;

  const evaluatedItems = orderItems.map((item) => {
    const nameLower = String(item.product_name || item.listing_title || '').toLowerCase();
    const isPerishable = nonReturnableCategories.some(c => nameLower.includes(c));
    const isExplicitlyNonReturnable = item.is_refundable === false;
    const isAlreadyReturned = activeReturnedItemIds.has(item.id);

    let eligible = true;
    let reason = 'Eligible for return';

    if (!isDelivered) {
      eligible = false;
      reason = 'Order must be delivered before initiating a return';
    } else if (!isWindowActive) {
      eligible = false;
      reason = `Return window expired (7-day policy ended on ${new Date(windowExpiryTime).toLocaleDateString('en-IN')})`;
    } else if (isAlreadyReturned) {
      eligible = false;
      reason = 'A return request is already active or processed for this item';
    } else if (isPerishable || isExplicitlyNonReturnable) {
      eligible = false;
      reason = 'Non-returnable item per marketplace hygiene and freshness policy';
    }

    const itemPrice = parseFloat(item.unit_price) || 0;
    const itemQty = parseInt(item.quantity, 10) || 1;
    const maxRefund = eligible ? parseFloat((itemPrice * itemQty).toFixed(2)) : 0;

    if (eligible) {
      eligibleCount += 1;
      totalMaxRefund += maxRefund;
    }

    return {
      order_item_id: item.id,
      listing_id: item.listing_id,
      product_name: item.product_name,
      category: item.category || 'General',
      quantity: itemQty,
      unit_price: itemPrice,
      max_refund_amount: maxRefund,
      is_eligible: eligible,
      ineligibility_reason: eligible ? null : reason,
      return_policy: isPerishable ? 'NON_RETURNABLE' : '7_DAYS_RETURN'
    };
  });

  totalMaxRefund = parseFloat(totalMaxRefund.toFixed(2));

  return {
    order_id: order.id,
    order_number: order.order_number,
    order_status: order.order_status || order.status,
    is_delivered: isDelivered,
    delivered_at: order.delivered_at || (isDelivered ? deliveryDate : null),
    return_window_days: returnWindowDays,
    return_window_expiry: new Date(windowExpiryTime).toISOString(),
    days_remaining: isDelivered ? daysRemaining : 0,
    is_window_active: isDelivered && isWindowActive,
    is_order_eligible: eligibleCount > 0,
    eligible_items_count: eligibleCount,
    total_items_count: orderItems.length,
    total_max_refundable: totalMaxRefund,
    items: evaluatedItems
  };
}

/**
 * Phase 5 Expansion: 2. Generate Printable Return Shipping Label
 * Generates barcode, printable payload, courier partner, and return warehouse address
 */
async function generateReturnLabel(returnId, customerId) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = customerId ? await resolveCustomerUserId(customerId) : null;

  const returnRes = await pool.query(
    `SELECT r.*, o.order_number, o.delivery_address
     FROM returns r
     JOIN orders o ON r.order_id = o.id
     WHERE r.id = $1 AND (r.customer_id = $2 OR $2 IS NULL)
     LIMIT 1`,
    [returnId, userId]
  );

  if (returnRes.rows.length === 0) {
    const err = new Error(`Return #${returnId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const currentReturn = returnRes.rows[0];

  // Barcode & Tracking generation
  const cleanId = currentReturn.id.replace(/-/g, '').slice(0, 10).toUpperCase();
  const labelBarcode = currentReturn.label_barcode || `RET-${cleanId}`;
  const trackingNumber = currentReturn.tracking_number || `AWB-RET-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const labelUrl = currentReturn.label_url || `/api/v1/customers/me/returns/${returnId}/label/view`;

  // Update return record with label data
  await pool.query(
    `UPDATE returns
     SET label_barcode = $2,
         tracking_number = $3,
         label_url = $4
     WHERE id = $1`,
    [returnId, labelBarcode, trackingNumber, labelUrl]
  );

  // Return items for label manifest
  const itemsRes = await pool.query(
    `SELECT ri.*, oi.product_name, oi.unit_price
     FROM return_items ri
     JOIN order_items oi ON ri.order_item_id = oi.id
     WHERE ri.return_id = $1`,
    [returnId]
  );

  const warehouseAddress = {
    hub_name: 'ADAB Central Reverse Logistics Fulfillment Hub',
    facility_code: 'FC-AMD-01',
    address_line: 'Plot 42-B, Industrial Park Phase II, Sanand GIDC',
    city: 'Ahmedabad',
    state: 'Gujarat',
    pincode: '382110',
    contact_phone: '+91 79 4000 8899',
    country: 'India'
  };

  return {
    return_id: currentReturn.id,
    order_id: currentReturn.order_id,
    order_number: currentReturn.order_number,
    return_status: currentReturn.status,
    label_barcode: labelBarcode,
    tracking_number: trackingNumber,
    courier_partner: 'Delhivery Reverse / Shadowfax Logistics',
    service_type: 'DOORSTEP_REVERSE_PICKUP',
    label_url: labelUrl,
    generated_at: new Date().toISOString(),
    return_warehouse: warehouseAddress,
    customer_pickup_address: currentReturn.pickup_address || currentReturn.delivery_address || {},
    refund_amount: parseFloat(currentReturn.refund_amount) || 0,
    items_manifest: itemsRes.rows.map(it => ({
      item_name: it.product_name,
      quantity: it.quantity,
      item_condition: it.item_condition,
      refund_amount: parseFloat(it.refund_amount) || 0
    })),
    instructions: [
      '1. Pack the item(s) securely in original packaging with tags intact.',
      '2. Affix this label to the outer box or present the digital barcode to the pickup executive.',
      '3. Retain the courier pickup acknowledgment receipt until refund is settled.'
    ]
  };
}

/**
 * Phase 5 Expansion: 3. Schedule Doorstep Courier Pickup
 * Select pickup date, time slot, and auto-assign courier partner
 */
async function scheduleReturnPickup(returnId, customerId, { pickupDate, timeSlot, pickupAddress } = {}) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = customerId ? await resolveCustomerUserId(customerId) : null;

  const returnRes = await pool.query(
    `SELECT r.*, o.order_number, o.delivery_address
     FROM returns r
     JOIN orders o ON r.order_id = o.id
     WHERE r.id = $1 AND (r.customer_id = $2 OR $2 IS NULL)
     LIMIT 1`,
    [returnId, userId]
  );

  if (returnRes.rows.length === 0) {
    const err = new Error(`Return #${returnId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const currentReturn = returnRes.rows[0];

  // Disallow rescheduling if return is completed, rejected, or cancelled
  if (['COMPLETED', 'REJECTED', 'CANCELLED', 'ITEM_PICKED'].includes(currentReturn.status)) {
    const err = new Error(`Cannot schedule pickup for return with status "${currentReturn.status}"`);
    err.statusCode = 400;
    throw err;
  }

  // Validate or default date & time slot
  const scheduledDate = pickupDate ? new Date(pickupDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const validSlots = [
    '09:00 AM - 12:00 PM',
    '10:00 AM - 01:00 PM',
    '01:00 PM - 04:00 PM',
    '02:00 PM - 05:00 PM',
    '05:00 PM - 08:00 PM'
  ];
  const slot = timeSlot && validSlots.includes(timeSlot) ? timeSlot : '10:00 AM - 01:00 PM';
  const resolvedAddress = pickupAddress || currentReturn.pickup_address || currentReturn.delivery_address || {};

  // Assign courier agent
  const agentName = 'Ramesh Kumar (Shadowfax Logistics)';
  const agentPhone = '+91 98765 43210';
  const trackingNumber = currentReturn.tracking_number || `AWB-RET-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

  // Update return record
  await pool.query(
    `UPDATE returns
     SET status = 'PICKUP_SCHEDULED',
         pickup_scheduled_date = $2,
         pickup_time_slot = $3,
         pickup_agent_name = $4,
         pickup_agent_phone = $5,
         pickup_address = $6,
         tracking_number = COALESCE(tracking_number, $7)
     WHERE id = $1`,
    [
      returnId,
      scheduledDate,
      slot,
      agentName,
      agentPhone,
      JSON.stringify(resolvedAddress),
      trackingNumber
    ]
  );

  // Record status history event
  const historyNotes = `Doorstep pickup scheduled for ${scheduledDate.toLocaleDateString('en-IN')} (${slot}) with agent ${agentName}`;
  await pool.query(
    `INSERT INTO return_status_history (
      return_id, previous_status, new_status, notes, changed_at, created_at
    ) VALUES ($1, $2, 'PICKUP_SCHEDULED', $3, NOW(), NOW())`,
    [returnId, currentReturn.status, historyNotes]
  );

  // Notify customer
  try {
    await pool.query(
      `INSERT INTO notifications (
        user_id, title, message, type, is_read, action_url, created_at
      ) VALUES ($1, $2, $3, 'ORDER_STATUS', false, '/returns', NOW())`,
      [
        currentReturn.customer_id,
        `Return Pickup Scheduled: #${currentReturn.order_number}`,
        `Your return pickup has been scheduled for ${scheduledDate.toLocaleDateString('en-IN')} (${slot}). Agent: ${agentName}.`
      ]
    );
  } catch (notifErr) {
    console.warn('Non-blocking notification error on pickup schedule:', notifErr.message);
  }

  return {
    return_id: returnId,
    order_number: currentReturn.order_number,
    status: 'PICKUP_SCHEDULED',
    pickup_date: scheduledDate.toISOString(),
    pickup_time_slot: slot,
    assigned_agent: {
      name: agentName,
      phone: agentPhone,
      courier: 'Shadowfax Logistics'
    },
    pickup_address: resolvedAddress,
    tracking_number: trackingNumber,
    message: `Doorstep pickup confirmed for ${scheduledDate.toLocaleDateString('en-IN')} between ${slot}`
  };
}

/**
 * Phase 5 Expansion: 4. Customer Cancellation of Active Return
 * Cancels return request, releases scheduled pickup, and voids pending refund
 */
async function confirmCancelReturn(returnId, customerId, { reason } = {}) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = customerId ? await resolveCustomerUserId(customerId) : null;

  const returnRes = await pool.query(
    `SELECT r.*, o.order_number
     FROM returns r
     JOIN orders o ON r.order_id = o.id
     WHERE r.id = $1 AND (r.customer_id = $2 OR $2 IS NULL)
     LIMIT 1`,
    [returnId, userId]
  );

  if (returnRes.rows.length === 0) {
    const err = new Error(`Return #${returnId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const currentReturn = returnRes.rows[0];

  // Guard against cancelling irreversible states
  if (['COMPLETED', 'ITEM_PICKED'].includes(currentReturn.status)) {
    const err = new Error(`Cannot cancel return once item is already picked up or completed`);
    err.statusCode = 400;
    throw err;
  }

  // Idempotency: if already cancelled, return success
  if (currentReturn.status === 'CANCELLED') {
    return {
      return_id: returnId,
      status: 'CANCELLED',
      order_number: currentReturn.order_number,
      cancellation_reason: currentReturn.cancellation_reason || 'Return cancelled by customer',
      cancelled_at: currentReturn.cancelled_at || new Date().toISOString(),
      message: 'Return request is already cancelled. You may keep your items.'
    };
  }

  const cancelReason = (reason || 'Customer chose to keep the item').trim();

  // 1. Update return record
  await pool.query(
    `UPDATE returns
     SET status = 'CANCELLED',
         cancellation_reason = $2,
         cancelled_at = NOW(),
         pickup_agent_name = NULL,
         pickup_agent_phone = NULL
     WHERE id = $1`,
    [returnId, cancelReason]
  );

  // 2. Void linked refund if initiated/pending
  await pool.query(
    `UPDATE refunds
     SET status = 'FAILED'
     WHERE return_id = $1 AND status = 'INITIATED'`,
    [returnId]
  );

  // 3. Record status history
  await pool.query(
    `INSERT INTO return_status_history (
      return_id, previous_status, new_status, notes, changed_at, created_at
    ) VALUES ($1, $2, 'CANCELLED', $3, NOW(), NOW())`,
    [returnId, currentReturn.status, `Return cancelled by customer. Reason: ${cancelReason}`]
  );

  // 4. Notify customer
  try {
    await pool.query(
      `INSERT INTO notifications (
        user_id, title, message, type, is_read, action_url, created_at
      ) VALUES ($1, $2, $3, 'ORDER_STATUS', false, '/returns', NOW())`,
      [
        currentReturn.customer_id,
        `Return Cancelled: #${currentReturn.order_number}`,
        `Your return request for order #${currentReturn.order_number} has been cancelled. You may keep your items!`
      ]
    );
  } catch (notifErr) {
    console.warn('Non-blocking notification error on return cancel:', notifErr.message);
  }

  return {
    return_id: returnId,
    order_number: currentReturn.order_number,
    status: 'CANCELLED',
    cancellation_reason: cancelReason,
    cancelled_at: new Date().toISOString(),
    message: 'Return request successfully cancelled. You can keep your items!'
  };
}

/**
 * Phase 5 Expansion: 5. Chronological Return Timeline & Status History
 * Returns step-by-step event log and full milestone progress matrix
 */
async function getReturnStatusHistory(returnId, customerId) {
  if (!returnId) {
    const err = new Error('Return ID is required');
    err.statusCode = 400;
    throw err;
  }

  const userId = customerId ? await resolveCustomerUserId(customerId) : null;

  const returnRes = await pool.query(
    `SELECT r.*, o.order_number, o.created_at as order_created_at
     FROM returns r
     JOIN orders o ON r.order_id = o.id
     WHERE r.id = $1 AND (r.customer_id = $2 OR $2 IS NULL)
     LIMIT 1`,
    [returnId, userId]
  );

  if (returnRes.rows.length === 0) {
    const err = new Error(`Return #${returnId} not found`);
    err.statusCode = 404;
    throw err;
  }

  const currentReturn = returnRes.rows[0];

  // Fetch chronological raw events
  const historyRes = await pool.query(
    `SELECT * FROM return_status_history
     WHERE return_id = $1
     ORDER BY COALESCE(changed_at, created_at) ASC`,
    [returnId]
  );
  const historyEvents = historyRes.rows;

  // Canonical milestones definition
  const milestoneDefinitions = [
    { key: 'REQUESTED', label: 'Return Initiated', description: 'Customer submitted return request' },
    { key: 'APPROVED', label: 'Return Approved', description: 'Seller approved return request' },
    { key: 'PICKUP_SCHEDULED', label: 'Pickup Scheduled', description: 'Courier pickup appointed' },
    { key: 'ITEM_PICKED', label: 'Item Collected', description: 'Courier agent collected package' },
    { key: 'IN_TRANSIT', label: 'In Transit', description: 'Package in transit to fulfillment center' },
    { key: 'INSPECTED', label: 'Quality Inspected', description: 'Item condition verified at warehouse' },
    { key: 'COMPLETED', label: 'Refund Completed', description: 'Refund credited to payment source' }
  ];

  const statusHierarchy = ['REQUESTED', 'APPROVED', 'PICKUP_SCHEDULED', 'ITEM_PICKED', 'IN_TRANSIT', 'INSPECTED', 'COMPLETED'];
  const currentIndex = statusHierarchy.indexOf(currentReturn.status);

  const formattedMilestones = milestoneDefinitions.map((m, idx) => {
    const matchingEvent = historyEvents.find(e => e.new_status === m.key);
    const isCompleted = currentReturn.status === 'CANCELLED'
      ? (m.key === 'REQUESTED' || !!matchingEvent)
      : (idx <= currentIndex || !!matchingEvent);

    return {
      key: m.key,
      label: m.label,
      description: m.description,
      is_completed: isCompleted,
      is_current: currentReturn.status === m.key,
      timestamp: matchingEvent?.changed_at || matchingEvent?.created_at || (isCompleted && m.key === 'REQUESTED' ? currentReturn.requested_at : null),
      notes: matchingEvent?.notes || null
    };
  });

  return {
    return_id: currentReturn.id,
    order_number: currentReturn.order_number,
    current_status: currentReturn.status,
    tracking_number: currentReturn.tracking_number,
    pickup_agent_name: currentReturn.pickup_agent_name,
    pickup_scheduled_date: currentReturn.pickup_scheduled_date,
    pickup_time_slot: currentReturn.pickup_time_slot,
    refund_amount: parseFloat(currentReturn.refund_amount) || 0,
    requested_at: currentReturn.requested_at,
    resolved_at: currentReturn.resolved_at,
    is_cancelled: currentReturn.status === 'CANCELLED',
    cancellation_reason: currentReturn.cancellation_reason,
    timeline: historyEvents.map(e => ({
      id: e.id,
      previous_status: e.previous_status,
      new_status: e.new_status,
      notes: e.notes,
      timestamp: e.changed_at || e.created_at
    })),
    milestones: formattedMilestones
  };
}

/**
 * Phase 5 Expansion: 6. Consolidated Customer Refunds Statement Summary
 * Aggregates financial totals: Total Refunded, Pending, and Failed
 */
async function getCustomerRefundsSummary(customerId) {
  const userId = await resolveCustomerUserId(customerId);

  const refundsRes = await pool.query(
    `SELECT ref.*, o.order_number, o.created_at as order_date,
            r.reason as return_reason, r.status as return_status
     FROM refunds ref
     JOIN orders o ON ref.order_id = o.id
     LEFT JOIN returns r ON ref.return_id = r.id
     WHERE o.customer_id = $1 OR ref.user_id = $1
     ORDER BY ref.created_at DESC`,
    [userId]
  );

  const allRefunds = refundsRes.rows;

  let totalRefunded = 0;
  let totalPending = 0;
  let totalFailed = 0;
  let processedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;

  for (const ref of allRefunds) {
    const amt = parseFloat(ref.amount) || 0;
    const st = String(ref.status || '').toUpperCase();

    if (['SUCCESS', 'PROCESSED', 'COMPLETED'].includes(st)) {
      totalRefunded += amt;
      processedCount += 1;
    } else if (['INITIATED', 'PENDING'].includes(st)) {
      totalPending += amt;
      pendingCount += 1;
    } else if (st === 'FAILED') {
      totalFailed += amt;
      failedCount += 1;
    }
  }

  totalRefunded = parseFloat(totalRefunded.toFixed(2));
  totalPending = parseFloat(totalPending.toFixed(2));
  totalFailed = parseFloat(totalFailed.toFixed(2));

  return {
    customer_id: userId,
    total_refunds_count: allRefunds.length,
    processed_count: processedCount,
    pending_count: pendingCount,
    failed_count: failedCount,
    financial_summary: {
      total_refunded: totalRefunded,
      total_pending: totalPending,
      total_failed: totalFailed,
      currency: 'INR'
    },
    recent_refunds: allRefunds.slice(0, 10).map(r => ({
      refund_id: r.id,
      order_id: r.order_id,
      order_number: r.order_number,
      return_id: r.return_id,
      amount: parseFloat(r.amount) || 0,
      refund_mode: r.refund_mode,
      status: r.status,
      dispute_status: r.dispute_status || 'NONE',
      dispute_ticket_id: r.dispute_ticket_id || null,
      gateway_refund_id: r.gateway_refund_id,
      created_at: r.created_at,
      processed_at: r.processed_at
    }))
  };
}

/**
 * Phase 5 Expansion: 7. Raise Customer Refund Dispute & Escalation Ticket
 * Creates a high-priority support ticket and links it to the refund record
 */
async function raiseRefundDispute(refundId, customerId, { reason, notes, attachments } = {}) {
  if (!refundId) {
    const err = new Error('Refund ID is required');
    err.statusCode = 400;
    throw err;
  }

  if (!reason || !reason.trim()) {
    const err = new Error('Dispute reason is required (e.g. REFUND_DELAYED, AMOUNT_MISMATCH, RETURN_REJECTED_UNFAIRLY)');
    err.statusCode = 400;
    throw err;
  }

  const userId = await resolveCustomerUserId(customerId);

  // Fetch refund record (supports refund id or return id)
  const refundRes = await pool.query(
    `SELECT ref.*, o.order_number, o.customer_id as order_customer_id
     FROM refunds ref
     JOIN orders o ON ref.order_id = o.id
     WHERE (ref.id = $1 OR ref.return_id = $1)
       AND (o.customer_id = $2 OR ref.user_id = $2)
     LIMIT 1`,
    [refundId, userId]
  );

  if (refundRes.rows.length === 0) {
    const err = new Error(`Refund #${refundId} not found or does not belong to your account`);
    err.statusCode = 404;
    throw err;
  }

  const refund = refundRes.rows[0];

  // Idempotency check: if dispute already under review
  if (refund.dispute_status === 'UNDER_REVIEW' && refund.dispute_ticket_id) {
    return {
      refund_id: refund.id,
      dispute_status: 'UNDER_REVIEW',
      dispute_ticket_id: refund.dispute_ticket_id,
      message: 'A dispute is already actively open and being reviewed for this refund.'
    };
  }

  const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const disputeReason = reason.trim();
  const disputeDescription = notes ? `${notes.trim()} (Category: ${disputeReason})` : `Customer raised refund dispute: ${disputeReason}`;
  const subject = `Refund Dispute: Order #${refund.order_number} (₹${refund.amount})`;

  // 1. Create support ticket
  const ticketRes = await pool.query(
    `INSERT INTO support_tickets (
      ticket_number, user_id, user_role, order_id, refund_id, return_id,
      category, priority, status, subject, description, created_at
    ) VALUES ($1, $2, 'CUSTOMER', $3, $4, $5, 'REFUND_DISPUTE', 'HIGH', 'OPEN', $6, $7, NOW())
    RETURNING *`,
    [
      ticketNumber,
      userId,
      refund.order_id,
      refund.id,
      refund.return_id,
      subject,
      disputeDescription
    ]
  );
  const createdTicket = ticketRes.rows[0];

  // 2. Insert message into support_messages
  const attachmentUrl = Array.isArray(attachments) && attachments.length > 0 ? attachments[0] : null;
  await pool.query(
    `INSERT INTO support_messages (
      ticket_id, sender_user_id, message, attachment_url, is_internal_admin_note, created_at
    ) VALUES ($1, $2, $3, $4, false, NOW())`,
    [
      createdTicket.id,
      userId,
      disputeDescription,
      attachmentUrl
    ]
  );

  // 3. Update refund with dispute state
  await pool.query(
    `UPDATE refunds
     SET dispute_status = 'UNDER_REVIEW',
         dispute_reason = $2,
         dispute_ticket_id = $3
     WHERE id = $1`,
    [refund.id, disputeReason, createdTicket.id]
  );

  // 4. Notify customer
  try {
    await pool.query(
      `INSERT INTO notifications (
        user_id, title, message, type, is_read, action_url, created_at
      ) VALUES ($1, $2, $3, 'GENERAL', false, '/account', NOW())`,
      [
        userId,
        `Dispute Escalated: #${ticketNumber}`,
        `Your refund dispute ticket #${ticketNumber} has been received. Our senior support team will resolve it within 24 hours.`
      ]
    );
  } catch (notifErr) {
    console.warn('Non-blocking notification error on dispute:', notifErr.message);
  }

  return {
    refund_id: refund.id,
    order_id: refund.order_id,
    order_number: refund.order_number,
    amount: parseFloat(refund.amount) || 0,
    dispute_status: 'UNDER_REVIEW',
    dispute_reason: disputeReason,
    dispute_ticket_id: createdTicket.id,
    ticket_number: ticketNumber,
    priority: 'HIGH',
    status: 'OPEN',
    message: 'Refund dispute ticket submitted successfully. Senior support will review and credit within 24 hours.'
  };
}

module.exports = {
  createOrderReturn,
  getCustomerReturns,
  getReturnById,
  cancelReturn,
  attachReturnEvidence,
  getCustomerRefunds,
  getRefundById,
  updateReturnStatus,
  // Phase 5 Enterprise Methods
  checkReturnEligibility,
  generateReturnLabel,
  scheduleReturnPickup,
  confirmCancelReturn,
  getReturnStatusHistory,
  getCustomerRefundsSummary,
  raiseRefundDispute
};

