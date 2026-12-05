const returnService = require('../services/returnService');
const { formatError } = require('../utils/errorHandler');
const { requireAuthenticatedUser } = require('../middleware/auth');

/**
 * Submit item-level return request with reason and quantities
 * POST /api/v1/customers/me/orders/:id/return
 * POST /api/v1/orders/:id/return
 */
async function createOrderReturn(req, res) {
  try {
    const { id: orderId } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const { reason, items, evidence_url, refund_mode } = req.body || {};

    const returnRecord = await returnService.createOrderReturn(orderId, {
      customerId,
      reason,
      items,
      evidence_url,
      refund_mode
    });

    return res.status(201).json({
      status: 'success',
      message: 'Return request submitted successfully',
      data: returnRecord
    });
  } catch (error) {
    console.error('Error creating order return:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * List all return requests for the authenticated customer
 * GET /api/v1/customers/me/returns
 */
async function getCustomerReturns(req, res) {
  try {
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const limit = parseInt(req.query.limit, 10) || 50;
    const offset = parseInt(req.query.offset, 10) || 0;

    const returns = await returnService.getCustomerReturns(customerId, { limit, offset });

    return res.json({
      status: 'success',
      data: returns
    });
  } catch (error) {
    console.error('Error fetching customer returns:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Get detailed return status and item breakdown
 * GET /api/v1/customers/me/returns/:id
 */
async function getReturnById(req, res) {
  try {
    const { id } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const returnDetail = await returnService.getReturnById(id, customerId);

    return res.json({
      status: 'success',
      data: returnDetail
    });
  } catch (error) {
    console.error('Error fetching return by ID:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Cancel an active return request
 * POST /api/v1/customers/me/returns/:id/cancel
 */
async function cancelReturn(req, res) {
  try {
    const { id } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const cancelledReturn = await returnService.cancelReturn(id, customerId);

    return res.json({
      status: 'success',
      message: 'Return request cancelled successfully',
      data: cancelledReturn
    });
  } catch (error) {
    console.error('Error cancelling return:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Attach photo/document evidence URL to return request
 * POST /api/v1/customers/me/returns/:id/evidence
 */
async function uploadReturnEvidence(req, res) {
  try {
    const { id } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const { evidence_url, notes } = req.body || {};

    const result = await returnService.attachReturnEvidence(id, customerId, {
      evidence_url,
      notes
    });

    return res.json({
      status: 'success',
      message: 'Return evidence attached successfully',
      data: result
    });
  } catch (error) {
    console.error('Error attaching return evidence:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * List all refund statuses for the authenticated customer
 * GET /api/v1/customers/me/refunds
 */
async function getCustomerRefunds(req, res) {
  try {
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const limit = parseInt(req.query.limit, 10) || 50;
    const offset = parseInt(req.query.offset, 10) || 0;

    const refunds = await returnService.getCustomerRefunds(customerId, { limit, offset });

    return res.json({
      status: 'success',
      data: refunds
    });
  } catch (error) {
    console.error('Error fetching refunds:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Get specific refund details by ID
 * GET /api/v1/customers/me/refunds/:id
 */
async function getRefundById(req, res) {
  try {
    const { id } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const refund = await returnService.getRefundById(id, customerId);

    return res.json({
      status: 'success',
      data: refund
    });
  } catch (error) {
    console.error('Error fetching refund by ID:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Update return status by admin or seller with refund lifecycle synchronization
 * PATCH/POST /api/v1/customers/me/returns/:id/status
 * PATCH/POST /api/v1/returns/:id/status
 */
async function updateReturnStatus(req, res) {
  try {
    const actorId = requireAuthenticatedUser(req, res);
    if (!actorId) return;

    const role = String(req.user?.userType || req.user?.user_type || req.user?.role || '').toUpperCase();
    if (!['ADMIN', 'SELLER', 'STAFF'].includes(role)) {
      return res.status(403).json({
        status: 'error',
        message: 'Access denied. Customers cannot directly approve or modify return status.'
      });
    }

    const { id } = req.params;
    const { status, notes, rejection_reason, gateway_refund_id } = req.body || {};

    if (!status) {
      return res.status(400).json({
        status: 'error',
        message: 'New status is required'
      });
    }

    const updated = await returnService.updateReturnStatus(id, status, {
      notes,
      rejection_reason,
      gateway_refund_id
    });

    return res.json({
      status: 'success',
      message: `Return status successfully updated to ${status}`,
      data: updated
    });
  } catch (error) {
    console.error('Error updating return status:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Phase 5 Expansion: 1. Check item/order return policy and eligibility
 * POST /api/v1/customers/me/orders/:id/return/eligibility
 * POST /api/v1/orders/:id/return/eligibility
 */
async function checkReturnEligibility(req, res) {
  try {
    const { id: orderId } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const { items } = req.body || {};

    const eligibility = await returnService.checkReturnEligibility(orderId, customerId, items);

    return res.json({
      status: 'success',
      data: eligibility
    });
  } catch (error) {
    console.error('Error checking return eligibility:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Phase 5 Expansion: 2. Generate printable return shipping label
 * POST /api/v1/customers/me/returns/:id/label
 * POST /api/v1/returns/:id/label
 */
async function generateReturnLabel(req, res) {
  try {
    const { id: returnId } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const label = await returnService.generateReturnLabel(returnId, customerId);

    return res.json({
      status: 'success',
      message: 'Return shipping label generated successfully',
      data: label
    });
  } catch (error) {
    console.error('Error generating return label:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Phase 5 Expansion: 3. Schedule doorstep courier pickup appointment
 * POST /api/v1/customers/me/returns/:id/pickup
 * POST /api/v1/returns/:id/pickup
 */
async function scheduleReturnPickup(req, res) {
  try {
    const { id: returnId } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const { pickupDate, timeSlot, pickupAddress } = req.body || {};

    const pickup = await returnService.scheduleReturnPickup(returnId, customerId, {
      pickupDate,
      timeSlot,
      pickupAddress
    });

    return res.json({
      status: 'success',
      message: pickup.message,
      data: pickup
    });
  } catch (error) {
    console.error('Error scheduling return pickup:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Phase 5 Expansion: 4. Customer cancellation of active return request
 * POST /api/v1/customers/me/returns/:id/cancel/confirm
 * POST /api/v1/returns/:id/cancel/confirm
 */
async function confirmCancelReturn(req, res) {
  try {
    const { id: returnId } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const { reason } = req.body || {};

    const result = await returnService.confirmCancelReturn(returnId, customerId, { reason });

    return res.json({
      status: 'success',
      message: result.message,
      data: result
    });
  } catch (error) {
    console.error('Error confirming return cancellation:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Phase 5 Expansion: 5. Return chronological status history & milestone timeline
 * GET /api/v1/customers/me/returns/:id/status-history
 * GET /api/v1/returns/:id/status-history
 */
async function getReturnStatusHistory(req, res) {
  try {
    const { id: returnId } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const history = await returnService.getReturnStatusHistory(returnId, customerId);

    return res.json({
      status: 'success',
      data: history
    });
  } catch (error) {
    console.error('Error fetching return status history:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Phase 5 Expansion: 6. Consolidated customer refunds financial statement
 * GET /api/v1/customers/me/refunds/summary
 * GET /api/v1/refunds/summary
 */
async function getCustomerRefundsSummary(req, res) {
  try {
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;

    const summary = await returnService.getCustomerRefundsSummary(customerId);

    return res.json({
      status: 'success',
      data: summary
    });
  } catch (error) {
    console.error('Error fetching refunds summary:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

/**
 * Phase 5 Expansion: 7. Raise refund dispute & escalation ticket
 * POST /api/v1/customers/me/refunds/:id/dispute
 * POST /api/v1/refunds/:id/dispute
 */
async function raiseRefundDispute(req, res) {
  try {
    const { id: refundId } = req.params;
    const customerId = requireAuthenticatedUser(req, res);
    if (!customerId) return;
    const { reason, notes, attachments } = req.body || {};

    const dispute = await returnService.raiseRefundDispute(refundId, customerId, {
      reason,
      notes,
      attachments
    });

    return res.status(201).json({
      status: 'success',
      message: dispute.message,
      data: dispute
    });
  } catch (error) {
    console.error('Error raising refund dispute:', error.message);
    const formatted = formatError(error);
    const statusCode = error.statusCode || formatted.statusCode || 400;
    return res.status(statusCode).json({
      status: 'error',
      message: error.message || formatted.response.message
    });
  }
}

module.exports = {
  createOrderReturn,
  getCustomerReturns,
  getReturnById,
  cancelReturn,
  uploadReturnEvidence,
  getCustomerRefunds,
  getRefundById,
  updateReturnStatus,
  // Phase 5 Enterprise Handlers
  checkReturnEligibility,
  generateReturnLabel,
  scheduleReturnPickup,
  confirmCancelReturn,
  getReturnStatusHistory,
  getCustomerRefundsSummary,
  raiseRefundDispute
};

