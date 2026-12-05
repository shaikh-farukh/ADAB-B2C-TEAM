const orderService = require('../services/orderService');
const { formatError } = require('../utils/errorHandler');
const { requireAuthenticatedUser } = require('../middleware/auth');

/**
 * Order Controller handling customer order retrieval, lifecycle, tracking, and invoicing
 * Strictly isolates customer orders: users can ONLY access their own orders.
 */

/**
 * Verifies that the requested order exists and strictly belongs to the requesting customer
 */
async function verifyOrderAccess(orderId, customerId) {
  if (!customerId) {
    const err = new Error('Authentication required. Please log in to view or manage this order.');
    err.statusCode = 401;
    throw err;
  }
  const order = await orderService.getOrderById(orderId);
  if (!order) {
    const err = new Error(`Order #${orderId} not found`);
    err.statusCode = 404;
    throw err;
  }
  if (order.customer_id && order.customer_id !== customerId) {
    const err = new Error('Access denied. You do not have permission to access another customer’s order.');
    err.statusCode = 403;
    throw err;
  }
  return order;
}

async function getOrders(req, res) {
  try {
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const orders = await orderService.getCustomerOrders(customerId);

    return res.json({
      status: 'success',
      data: orders
    });
  } catch (error) {
    console.error('Error fetching orders:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function getOrder(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const order = await verifyOrderAccess(id, customerId);

    return res.json({
      status: 'success',
      data: order
    });
  } catch (error) {
    console.error('Error fetching order by ID:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function cancelOrder(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    await verifyOrderAccess(id, customerId);

    const cancelledOrder = await orderService.cancelOrder(id, customerId);

    return res.json({
      status: 'success',
      message: 'Order cancelled successfully',
      data: cancelledOrder
    });
  } catch (error) {
    console.error('Error cancelling order:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function reorderOrder(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    await verifyOrderAccess(id, customerId);

    const sessionToken = req.headers['x-session-token'] || null;
    const result = await orderService.reorderOrder(id, { customerId, sessionToken });

    return res.json({
      status: 'success',
      message: `${result.added_count} items added to your cart`,
      data: result
    });
  } catch (error) {
    console.error('Error reordering order:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function getOrderStatusHistory(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    await verifyOrderAccess(id, customerId);

    const history = await orderService.getOrderStatusHistory(id);

    return res.json({
      status: 'success',
      data: history
    });
  } catch (error) {
    console.error('Error fetching order status history:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function getOrderShipments(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    await verifyOrderAccess(id, customerId);

    const shipments = await orderService.getOrderShipments(id);

    return res.json({
      status: 'success',
      data: shipments
    });
  } catch (error) {
    console.error('Error fetching order shipments:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function getOrderTracking(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    await verifyOrderAccess(id, customerId);

    const tracking = await orderService.getOrderTracking(id);

    return res.json({
      status: 'success',
      data: tracking
    });
  } catch (error) {
    console.error('Error fetching order tracking:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function getOrderInvoice(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }

    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    await verifyOrderAccess(id, customerId);

    const invoice = await orderService.getOrderInvoice(id);

    return res.json({
      status: 'success',
      data: invoice
    });
  } catch (error) {
    console.error('Error fetching order invoice:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

async function updateOrderStatus(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const {
      status,
      notes,
      rider_latitude,
      rider_longitude,
      carrier_name,
      tracking_number
    } = req.body;

    if (!status) {
      return res.status(400).json({
        status: 'error',
        message: 'A valid status is required to update order status'
      });
    }

    const changedByUserId = requireAuthenticatedUser(req, res);
    if (!changedByUserId) return;

    const role = String(req.user?.userType || req.user?.user_type || req.user?.role || '').toUpperCase();
    if (!['ADMIN', 'SELLER', 'STAFF'].includes(role)) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Customers cannot directly modify order status.'
      });
    }

    const updatedOrder = await orderService.updateOrderStatus(id, status, {
      changedByUserId,
      notes,
      riderLatitude: rider_latitude,
      riderLongitude: rider_longitude,
      carrierName: carrier_name,
      trackingNumber: tracking_number
    });

    const tracking = await orderService.getOrderTracking(id);

    return res.json({
      status: 'success',
      message: `Order status successfully transitioned to ${status}`,
      data: {
        order: updatedOrder,
        tracking
      }
    });
  } catch (error) {
    console.error('Error updating order status:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

// ============================================================================
// PHASE 4 ENTERPRISE CONTROLLERS
// ============================================================================

/**
 * 1. API 28: Get Payment Receipt Breakdown for Order
 * GET /api/v1/customers/me/orders/:id/payment
 */
async function getOrderPayment(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const paymentData = await orderService.getOrderPaymentDetails(id, customerId);

    return res.json({
      status: 'success',
      data: paymentData
    });
  } catch (error) {
    console.error('Error fetching order payment details:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

/**
 * 2. API 29: Download Official GST Tax Invoice
 * GET /api/v1/customers/me/orders/:id/invoice/download
 */
async function downloadInvoice(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const invoiceData = await orderService.getOrderInvoiceDownload(id, customerId);

    // Provide Content-Disposition header for attachment downloads
    res.setHeader('Content-Disposition', `attachment; filename="${invoiceData.filename}"`);
    return res.json({
      status: 'success',
      data: invoiceData
    });
  } catch (error) {
    console.error('Error downloading invoice:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

/**
 * 3. API 30: Preview Order Cancellation (Items, Refund Destination, Fees)
 * POST /api/v1/customers/me/orders/:id/cancel/preview
 */
async function cancelPreview(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const preview = await orderService.previewOrderCancellation(id, customerId, req.body || {});

    return res.json({
      status: 'success',
      data: preview
    });
  } catch (error) {
    console.error('Error previewing cancellation:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

/**
 * 4. API 31: Confirm Order Cancellation
 * POST /api/v1/customers/me/orders/:id/cancel/confirm
 */
async function cancelConfirm(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const result = await orderService.confirmOrderCancellation(id, customerId, req.body || {});

    return res.json({
      status: 'success',
      message: 'Order cancelled successfully and inventory restored',
      data: result
    });
  } catch (error) {
    console.error('Error confirming cancellation:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

/**
 * 5. API 32: Validate Order Items for Reorder
 * POST /api/v1/customers/me/orders/:id/reorder/validate
 */
async function validateReorder(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const validation = await orderService.validateOrderReorder(id, customerId);

    return res.json({
      status: 'success',
      data: validation
    });
  } catch (error) {
    console.error('Error validating reorder:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

/**
 * 6. API 33: Granular Item-level Tracking & Package Assignment
 * GET /api/v1/customers/me/orders/:id/items
 */
async function getOrderItems(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const itemsData = await orderService.getOrderItemsGranular(id, customerId);

    return res.json({
      status: 'success',
      data: itemsData
    });
  } catch (error) {
    console.error('Error getting granular order items:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

/**
 * 7. API 34: Dedicated Courier Shipment Package Tracking
 * GET /api/v1/customers/me/orders/:id/shipments/:shipmentId
 */
async function getShipmentPackage(req, res) {
  try {
    const { id, shipmentId } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    if (!shipmentId) {
      return res.status(400).json({ status: 'error', message: 'Shipment ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const shipmentData = await orderService.getShipmentPackageDetails(id, shipmentId, customerId);

    return res.json({
      status: 'success',
      data: shipmentData
    });
  } catch (error) {
    console.error('Error getting shipment package details:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

/**
 * 8. API 35: Dynamic Real-time Delivery ETA & Guarantee
 * GET /api/v1/customers/me/orders/:id/delivery-eta
 */
async function getOrderDeliveryEta(req, res) {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Order ID is required' });
    }
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const etaData = await orderService.getOrderDeliveryEta(id, customerId);

    return res.json({
      status: 'success',
      data: etaData
    });
  } catch (error) {
    console.error('Error getting delivery ETA:', error.message);
    const { statusCode, response } = formatError(error);
    return res.status(error.statusCode || error.status || statusCode).json(response);
  }
}

module.exports = {
  getOrders,
  getOrder,
  cancelOrder,
  reorderOrder,
  getOrderStatusHistory,
  getOrderShipments,
  getOrderTracking,
  getOrderInvoice,
  updateOrderStatus,
  // Phase 4 Enterprise Controllers
  getOrderPayment,
  downloadInvoice,
  cancelPreview,
  cancelConfirm,
  validateReorder,
  getOrderItems,
  getShipmentPackage,
  getOrderDeliveryEta
};

