const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const returnController = require('../controllers/returnController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', orderController.getOrders);
router.get('/:id', orderController.getOrder);
router.post('/:id/cancel', orderController.cancelOrder);
router.post('/:id/reorder', orderController.reorderOrder);
router.post('/:id/return', returnController.createOrderReturn);
router.get('/:id/status-history', orderController.getOrderStatusHistory);
router.get('/:id/shipments', orderController.getOrderShipments);
router.get('/:id/tracking', orderController.getOrderTracking);
router.get('/:id/invoice', orderController.getOrderInvoice);
router.patch('/:id/status', requireRole('ADMIN', 'SELLER', 'STAFF'), orderController.updateOrderStatus);
router.post('/:id/status', requireRole('ADMIN', 'SELLER', 'STAFF'), orderController.updateOrderStatus);

// Phase 4 Enterprise Order Endpoints
router.get('/:id/payment', orderController.getOrderPayment);
router.get('/:id/invoice/download', orderController.downloadInvoice);
router.post('/:id/cancel/preview', orderController.cancelPreview);
router.post('/:id/cancel/confirm', orderController.cancelConfirm);
router.post('/:id/reorder/validate', orderController.validateReorder);
router.get('/:id/items', orderController.getOrderItems);
router.get('/:id/shipments/:shipmentId', orderController.getShipmentPackage);
router.get('/:id/delivery-eta', orderController.getOrderDeliveryEta);

module.exports = router;

