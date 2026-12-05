


const express = require('express');
const catalogController = require('../controllers/catalogController');
const reviewController = require('../controllers/reviewController');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

const deprecatedAlias = (canonicalEndpoint) => (req, res, next) => {
  res.set('Deprecation', 'true');
  res.set('X-Canonical-Endpoint', canonicalEndpoint);
  next();
};

// --- 1. Top-Level Discovery & Search ---
router.get('/products', catalogController.getProducts);
router.get('/search', catalogController.searchProducts);
router.get('/search/suggestions', catalogController.getSearchSuggestions);
router.get('/search/filters', catalogController.getSearchFilters);
router.get('/search/popular', catalogController.getPopularSearches);
router.post('/search/feedback', catalogController.recordSearchFeedback);

// --- 2. Filter Facets & Home Aggregation ---
router.get('/filters', catalogController.getFilters);
router.get('/home', catalogController.getHome);
router.get('/banners', catalogController.getBanners);
router.get('/recommended', catalogController.getRecommended);

// --- 3. Categories Hierarchy & Taxonomy ---
router.get('/categories', catalogController.getCategories);
router.get('/categories/tree', catalogController.getCategoryTree);
router.get('/categories/:id/children', catalogController.getCategoryChildren);
router.get('/categories/:slug/products', catalogController.getProductsByCategory);

// --- 4. Brands ---
router.get('/brands', catalogController.getBrands);
router.get('/brands/:slug/products', catalogController.getBrandProducts);

// --- 5. Deals & Promotions ---
router.get('/deals', catalogController.getDeals);
router.get('/deals/featured', catalogController.getFeaturedDeals);
router.get('/deals/categories', catalogController.getDealCategories);
router.get('/deals/:id', catalogController.getDealById);
router.get('/promotions', catalogController.getPromotions);

// --- 6. Sellers & Storefronts ---
// Deprecated store routes kept for backward compatibility; canonical routes are /sellers*
router.get('/stores', deprecatedAlias('/api/v1/catalog/sellers'), catalogController.getSellers);
router.get('/stores/:id/products', deprecatedAlias('/api/v1/catalog/sellers/:id/products'), catalogController.getStoreProducts);
router.get('/stores/:id', deprecatedAlias('/api/v1/catalog/sellers/:id'), catalogController.getSellerById);
router.get('/sellers', catalogController.getSellers);
router.get('/sellers/:id/products', catalogController.getSellerProducts);
router.get('/sellers/:id/summary', catalogController.getSellerSummary);
router.get('/sellers/:id/ratings', catalogController.getSellerRatings);
router.get('/sellers/:id/reviews', catalogController.getSellerReviews);
router.get('/sellers/:id', catalogController.getSellerById);

// --- 7. Granular Product Details (PDP) ---
router.get('/products/:id/sellers', catalogController.getProductSellers);
router.get('/products/:id/related', catalogController.getRelatedProducts);
router.get('/products/:id/reviews', reviewController.getProductReviews);
router.post('/products/:id/reviews', requireAuth, reviewController.createVerifiedReview);
router.get('/products/:id/availability', catalogController.getProductAvailability);
router.get('/products/:id/variants', catalogController.getProductVariants);
router.get('/products/:id/price', catalogController.getProductPrice);
router.get('/products/:id/media', catalogController.getProductMedia);
router.get('/products/:id/specifications', catalogController.getProductSpecifications);
router.get('/products/:id/frequently-bought-together', catalogController.getFrequentlyBoughtTogether);
router.get('/products/:id', catalogController.getProductById);

module.exports = router;
