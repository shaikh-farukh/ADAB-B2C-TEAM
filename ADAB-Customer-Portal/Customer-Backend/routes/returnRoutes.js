const express = require('express');
const router = express.Router();
const returnController = require('../controllers/returnController');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

// Returns routes: /api/v1/returns/*
router.get('/', returnController.getCustomerReturns);
router.get('/:id', returnController.getReturnById);
router.patch('/:id/status', requireRole('ADMIN', 'SELLER', 'STAFF'), returnController.updateReturnStatus);
router.post('/:id/status', requireRole('ADMIN', 'SELLER', 'STAFF'), returnController.updateReturnStatus);
router.post('/:id/cancel', returnController.cancelReturn);
router.post('/:id/cancel/confirm', returnController.confirmCancelReturn);
router.post('/:id/label', returnController.generateReturnLabel);
router.post('/:id/pickup', returnController.scheduleReturnPickup);
router.get('/:id/status-history', returnController.getReturnStatusHistory);
router.post('/:id/evidence', returnController.uploadReturnEvidence);

module.exports = router;
