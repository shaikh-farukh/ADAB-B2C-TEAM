const express = require('express');
const supportController = require('../controllers/supportController');
const cloudinary = require('../utils/cloudinary');

const router = express.Router();

// POST /api/v1/support/upload-sign — Cloudinary signature for support screenshots/attachments
router.post('/upload-sign', (req, res) => {
  try {
    const customerId = req.userId || (req.user && req.user.id) || req.headers['x-user-id'] || 'customer';
    const { fileType, fileSize, contextId } = req.body || {};
    const signatureData = cloudinary.generateUploadSignature(customerId, fileType, fileSize, 'support', contextId);
    return res.json({ status: 'success', data: signatureData });
  } catch (error) {
    return res.status(error.status || error.statusCode || 400).json({
      status: 'error',
      code: error.code || 'SIGNATURE_FAILED',
      message: error.message
    });
  }
});
router.post('/tickets/upload-sign', (req, res) => {
  try {
    const customerId = req.userId || (req.user && req.user.id) || req.headers['x-user-id'] || 'customer';
    const { fileType, fileSize, contextId } = req.body || {};
    const signatureData = cloudinary.generateUploadSignature(customerId, fileType, fileSize, 'support', contextId);
    return res.json({ status: 'success', data: signatureData });
  } catch (error) {
    return res.status(error.status || error.statusCode || 400).json({
      status: 'error',
      code: error.code || 'SIGNATURE_FAILED',
      message: error.message
    });
  }
});

// POST /api/v1/support/tickets — Create ticket
router.post('/tickets', supportController.createTicket);

// GET /api/v1/support/tickets — List tickets
router.get('/tickets', supportController.getCustomerTickets);

// GET /api/v1/support/tickets/:id/status — Get ticket status & SLA details (API 48)
router.get('/tickets/:id/status', supportController.getTicketStatusAndSla);

// GET /api/v1/support/tickets/:id — Get ticket details & messages
router.get('/tickets/:id', supportController.getTicketDetails);

// POST /api/v1/support/tickets/:id/messages — Send reply message
router.post('/tickets/:id/messages', supportController.sendTicketMessage);

// PATCH /api/v1/support/tickets/:id — Update ticket status
router.patch('/tickets/:id', supportController.updateTicketStatus);

module.exports = router;
