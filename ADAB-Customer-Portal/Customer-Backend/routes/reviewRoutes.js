const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

router.post('/upload-sign', reviewController.getReviewUploadSignature);
router.get('/:id', reviewController.getCustomerReviewById);
router.patch('/:id', reviewController.updateReview);
router.delete('/:id', reviewController.deleteReview);
router.post('/:id/media', reviewController.uploadReviewMedia);
router.post('/:id/helpful', reviewController.markReviewHelpful);
router.delete('/:id/helpful', reviewController.unmarkReviewHelpful);

module.exports = router;
