const pool = require('../db');
const geocodingService = require('./geocodingService');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ELIGIBLE_LISTING_STATUS_SQL = `sl.approval_status IN ('APPROVED', 'PUBLISHED')`;
const ELIGIBLE_BARE_LISTING_STATUS_SQL = `approval_status IN ('APPROVED', 'PUBLISHED')`;

function isValidUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

function isApprovedListingStatus(status) {
  return status === 'APPROVED' || status === 'PUBLISHED';
}

function buildCategoryDescendantsSql(rootMatchSql) {
  return `
    sl.category_id IN (
      WITH RECURSIVE cat_descendants AS (
        SELECT id, 1 AS depth
        FROM categories
        WHERE is_active = true
          AND (${rootMatchSql})
        UNION ALL
        SELECT child.id, cd.depth + 1
        FROM categories child
        INNER JOIN cat_descendants cd ON child.parent_id = cd.id
        WHERE child.is_active = true
          AND cd.depth < 5
      )
      SELECT id FROM cat_descendants
    )
  `;
}

/**
 * High-precision Haversine distance computation in kilometers
 */
function calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    lat1 === null || lon1 === null || lat2 === null || lon2 === null ||
    isNaN(lat1) || isNaN(lon1) || isNaN(lat2) || isNaN(lon2)
  ) {
    return null;
  }
  const R = 6371; // Earth mean radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Accurately resolves customer latitude and longitude from:
 * 1. Explicit query parameters (lat/lng)
 * 2. Pincode / locality / address geocoding
 * 3. Authenticated customer default address from database
 */
async function resolveCustomerCoordinates(locationFilters = {}, userId = null) {
  let customerLat = null;
  let customerLng = null;

  const rawLat = parseFloat(locationFilters.latitude || locationFilters.lat);
  const rawLng = parseFloat(locationFilters.longitude || locationFilters.lng);
  if (!isNaN(rawLat) && !isNaN(rawLng) && rawLat !== 0 && rawLng !== 0) {
    customerLat = rawLat;
    customerLng = rawLng;
  } else {
    const pin = (locationFilters.pincode || locationFilters.pin || '').toString().trim();
    const city = (locationFilters.city || '').toString().trim();
    const address = (locationFilters.addressLine || locationFilters.address || '').toString().trim();
    if (pin || city || address) {
      const resolved = geocodingService.resolveCoordinatesSync({
        pincode: pin,
        city,
        address_line: address
      }, city || 'Surat');
      if (resolved?.latitude && resolved?.longitude) {
        customerLat = resolved.latitude;
        customerLng = resolved.longitude;
      }
    }
  }

  if ((!customerLat || !customerLng) && userId) {
    try {
      const addrRes = await pool.query(`
        SELECT latitude, longitude, city, pincode, address_line
        FROM customer_addresses
        WHERE customer_id = $1
        ORDER BY is_default DESC, created_at DESC
        LIMIT 1
      `, [userId]);
      if (addrRes.rows.length > 0) {
        const row = addrRes.rows[0];
        const aLat = parseFloat(row.latitude);
        const aLng = parseFloat(row.longitude);
        if (!isNaN(aLat) && !isNaN(aLng) && aLat !== 0 && aLng !== 0) {
          customerLat = aLat;
          customerLng = aLng;
        } else if (row.pincode || row.city) {
          const resolved = geocodingService.resolveCoordinatesSync(row, row.city || 'Surat');
          if (resolved?.latitude && resolved?.longitude) {
            customerLat = resolved.latitude;
            customerLng = resolved.longitude;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  return { customerLat, customerLng };
}

const SEARCH_FEEDBACK_TABLE_DDL = `
  CREATE TABLE IF NOT EXISTS search_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query TEXT NOT NULL DEFAULT '',
    clicked_listing_id UUID,
    rating INTEGER DEFAULT 5,
    helpful BOOLEAN,
    created_at TIMESTAMPTZ DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_search_feedback_created_at ON search_feedback(created_at DESC);
`;

async function queryWithSearchFeedbackTable(sql, params = []) {
  try {
    return await pool.query(sql, params);
  } catch (err) {
    if (err && err.code === '42P01') {
      await pool.query(SEARCH_FEEDBACK_TABLE_DDL);
      return pool.query(sql, params);
    }
    throw err;
  }
}

async function fetchProductVariantsForListing(listing) {
  const masterId = isValidUuid(listing.master_catalog_id) ? listing.master_catalog_id : null;
  const listingId = isValidUuid(listing.id) ? listing.id : null;
  const sku = listing.sku ? String(listing.sku).trim() : null;

  try {
    const res = await pool.query(`
      SELECT
        pv.id,
        pv.variant_name as name,
        pv.sku,
        pv.pack_size,
        pv.mrp,
        COALESCE(pv.base_cost, pv.mrp) as price,
        pv.is_active
      FROM product_variants pv
      WHERE (
        ($1::uuid IS NOT NULL AND pv.product_id = $1::uuid)
        OR ($2::uuid IS NOT NULL AND pv.product_id = $2::uuid)
        OR ($3::varchar IS NOT NULL AND pv.sku = $3::varchar)
      )
      AND (pv.is_active IS NULL OR pv.is_active = true)
      ORDER BY pv.created_at ASC, pv.variant_name ASC
    `, [masterId, listingId, sku]);

    if (res.rows.length > 0) {
      return res.rows.map(r => ({
        id: r.id,
        name: r.name,
        sku: r.sku,
        pack_size: r.pack_size,
        mrp: parseFloat(r.mrp || listing.mrp || listing.sell_price || listing.price || 0),
        price: parseFloat(r.price || listing.sell_price || listing.price || 0),
        is_active: r.is_active !== false
      }));
    }
  } catch (err) {
    console.warn('Could not query product_variants:', err.message);
  }

  return [
    {
      id: listing.id,
      name: listing.unit || 'Standard Pack',
      sku: listing.sku || 'SKU-STD',
      pack_size: listing.unit || '1 pc',
      price: parseFloat(listing.sell_price || listing.price || 0),
      mrp: parseFloat(listing.mrp || listing.sell_price || listing.price || 0),
      inStock: parseInt(listing.stock_qty || 0, 10) > 0
    }
  ];
}

/**
 * 1. GET /api/v1/catalog/products
 * Root product discovery list
 */
exports.getProducts = async (filters = {}) => {
  return exports.searchProducts(filters);
};

/**
 * 2. GET /api/v1/catalog/products/:id
 * Complete PDP dataset
 */
exports.getProductById = async (id) => {
  if (!isValidUuid(id)) return null;
  const res = await pool.query(`
    SELECT
      sl.id,
      sl.title as name,
      sl.sell_price as price,
      sl.mrp,
      sl.stock_qty,
      sl.sku,
      sl.unit,
      sl.brand_tag,
      sl.rating,
      sl.review_count as reviews,
      sl.store_id,
      st.id as "storeId",
      COALESCE(st.store_name, 'AgroFoods') as "sellerName",
      COALESCE(st.store_name, 'AgroFoods') as "storeName",
      COALESCE(st.rating, 5.0) as "sellerRating",
      st.address_line as "sellerArea",
      st.delivery_radius_km as "deliveryRadius",
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://via.placeholder.com/150') as image,
      sl.is_active as status,
      sl.approval_status,
      c.slug as category_slug,
      c.name as category_name,
      sl.original_listing_id,
      sl.manufacturer_product_id,
      CASE 
        WHEN sl.original_listing_id IS NOT NULL OR sl.manufacturer_product_id IS NOT NULL OR pp.id IS NOT NULL THEN true
        ELSE false
      END as "isResellerProduct",
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as "originalSellerName",
      COALESCE(orig_st.id, pp_st.id) as "originalStoreId",
      COALESCE(orig_st.city, pp_st.city, mfg_u.city) as "originalSellerCity",
      COALESCE(orig_sl.brand_tag, mfg_p.product_name) as "originalBrand"
    FROM seller_listings sl
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    WHERE sl.id = $1
      AND sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
  `, [id]);

  if (res.rows.length === 0) return null;
  const row = res.rows[0];

  // Fetch real reviews from reviews table
  let reviewsList = [];
  try {
    const revRes = await pool.query(`
      SELECT
        r.id,
        COALESCE(u.full_name, 'Verified Customer') as user,
        r.rating,
        r.title,
        r.comment,
        TO_CHAR(r.created_at, 'DD Mon YYYY') as date,
        true as is_verified
      FROM reviews r
      LEFT JOIN users u ON r.customer_id = u.id
      WHERE r.listing_id = $1
      ORDER BY r.created_at DESC
      LIMIT 10
    `, [id]);
    reviewsList = revRes.rows.map(r => ({
      ...r,
      rating: parseFloat(r.rating)
    }));
  } catch (err) {
    // Graceful fallback if table is empty
  }

  const price = parseFloat(row.price);
  const mrp = parseFloat(row.mrp);
  const stockQty = parseInt(row.stock_qty || 0, 10);

  const specs = {
    brand: row.originalBrand || row.brand_tag || "Fresh Farms",
    unit: row.unit || "Pack",
    sku: row.sku || "SKU-LIVE",
    availability: stockQty > 0 ? `${stockQty} units available` : "Out of Stock"
  };
  if (row.originalSellerName) {
    specs["originalManufacturerOrSeller"] = row.originalSellerName;
    if (row.originalSellerCity) {
      specs["sourceLocation"] = row.originalSellerCity;
    }
  }

  const [variants, galleryImages] = await Promise.all([
    fetchProductVariantsForListing({
      id: row.id,
      master_catalog_id: row.master_catalog_id,
      unit: row.unit,
      sell_price: price,
      mrp,
      stock_qty: stockQty,
      sku: row.sku
    }),
    (async () => {
      try {
        const imgRes = await pool.query(`
          SELECT image_url
          FROM product_images
          WHERE product_id = $1::uuid
             OR ($2::uuid IS NOT NULL AND product_id = $2::uuid)
          ORDER BY (product_id = $1::uuid) DESC, is_primary DESC, display_order ASC
          LIMIT 6
        `, [row.id, isValidUuid(row.master_catalog_id) ? row.master_catalog_id : null]);
        if (imgRes.rows.length > 0) {
          return imgRes.rows.map(r => r.image_url).filter(Boolean);
        }
      } catch {
        // fallback below
      }
      return [row.image, 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80'];
    })()
  ]);

  return {
    ...row,
    isResellerProduct: Boolean(row.isResellerProduct),
    originalSellerName: row.originalSellerName || null,
    originalStoreId: row.originalStoreId || null,
    originalSellerCity: row.originalSellerCity || null,
    originalBrand: row.originalBrand || null,
    status: row.status ? 'PUBLISHED' : 'HIDDEN',
    price,
    mrp,
    rating: parseFloat(row.rating || 4.5),
    sellerRating: parseFloat(row.sellerRating || 5.0),
    stock_qty: stockQty,
    in_stock: stockQty > 0,
    discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0,
    description: "Detailed product description sourced directly from verified merchant listings on ADAB Marketplace.",
    images: galleryImages,
    specs,
    variants,
    deliveryEstimate: '14-45 mins Express Delivery available',
    returnPolicy: '7 Days Returnable',
    reviewsList
  };
};

/**
 * 3. GET /api/v1/catalog/products/:id/sellers
 * Return seller offers for a product
 */
exports.getProductSellers = async (id) => {
  if (!isValidUuid(id)) return [];
  const res = await pool.query(`
    SELECT
      sl.id,
      sl.sell_price as price,
      sl.mrp,
      sl.stock_qty,
      '14-45 mins Express Delivery' as delivery_estimate,
      COALESCE(st.store_name, 'Shabbir Kirana Store') as store_name,
      COALESCE(st.rating, 5.0) as rating,
      st.id as store_id,
      '7 Days Returnable' as return_policy
    FROM seller_listings sl
    LEFT JOIN stores st ON sl.store_id = st.id
    WHERE (
      sl.id = $1
      OR (sl.master_catalog_id IS NOT NULL AND sl.master_catalog_id = (SELECT master_catalog_id FROM seller_listings WHERE id = $1 LIMIT 1))
      OR (sl.category_id = (SELECT category_id FROM seller_listings WHERE id = $1 LIMIT 1) AND sl.id != $1)
    )
    AND sl.is_active = true
    AND ${ELIGIBLE_LISTING_STATUS_SQL}
    LIMIT 5
  `, [id]);

  return res.rows.map(row => ({
    ...row,
    price: parseFloat(row.price),
    mrp: parseFloat(row.mrp),
    rating: parseFloat(row.rating || 5.0),
    stock_qty: parseInt(row.stock_qty || 0, 10),
    return_policy: row.return_policy || "7 Days Returnable"
  }));
};

/**
 * 4. GET /api/v1/catalog/products/:id/related
 * Return related products
 */
exports.getRelatedProducts = async (id) => {
  if (!isValidUuid(id)) return [];
  const current = await pool.query('SELECT category_id FROM seller_listings WHERE id = $1', [id]);
  const catId = current.rows[0]?.category_id;

  const res = await pool.query(`
    SELECT
      sl.id,
      sl.title as name,
      sl.sell_price as price,
      sl.mrp,
      sl.stock_qty,
      sl.rating,
      sl.review_count as reviews,
      st.id as "storeId",
      COALESCE(st.store_name, 'Shabbir Kirana Store') as "sellerName",
      COALESCE(st.store_name, 'Shabbir Kirana Store') as "storeName",
      COALESCE(st.rating, 5.0) as "sellerRating",
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://via.placeholder.com/150') as image,
      sl.is_active as status,
      sl.original_listing_id,
      sl.manufacturer_product_id,
      CASE 
        WHEN sl.original_listing_id IS NOT NULL OR sl.manufacturer_product_id IS NOT NULL OR pp.id IS NOT NULL THEN true
        ELSE false
      END as "isResellerProduct",
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as "originalSellerName",
      COALESCE(orig_st.id, pp_st.id) as "originalStoreId",
      COALESCE(orig_st.city, pp_st.city, mfg_u.city) as "originalSellerCity",
      COALESCE(orig_sl.brand_tag, mfg_p.product_name) as "originalBrand"
    FROM seller_listings sl
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    WHERE sl.id != $1
      AND ($2::int IS NULL OR sl.category_id = $2)
      AND sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
    LIMIT 6
  `, [id, catId || null]);

  return res.rows.map(row => {
    const price = parseFloat(row.price);
    const mrp = parseFloat(row.mrp);
    const stockQty = parseInt(row.stock_qty || 0, 10);
    return {
      ...row,
      isResellerProduct: Boolean(row.isResellerProduct),
      originalSellerName: row.originalSellerName || null,
      originalStoreId: row.originalStoreId || null,
      originalSellerCity: row.originalSellerCity || null,
      originalBrand: row.originalBrand || null,
      status: row.status ? 'PUBLISHED' : 'HIDDEN',
      price,
      mrp,
      rating: parseFloat(row.rating || 4.5),
      sellerRating: parseFloat(row.sellerRating || 5.0),
      stock_qty: stockQty,
      in_stock: stockQty > 0,
      discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0
    };
  });
};

/**
 * 5. GET /api/v1/catalog/products/:id/availability
 * Real-time sellability and stock messaging
 */
exports.getProductAvailability = async (id) => {
  if (!isValidUuid(id)) return null;
  const res = await pool.query(`
    SELECT id, title, sell_price, stock_qty, is_active, approval_status, min_order_qty
    FROM seller_listings
    WHERE id = $1
  `, [id]);

  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  const stock = parseInt(row.stock_qty || 0, 10);
  const isApproved = isApprovedListingStatus(row.approval_status);
  const isAvailable = row.is_active && isApproved && stock > 0;

  let message = "Out of Stock";
  if (isAvailable) {
    message = stock <= 5 ? `Only ${stock} left in stock - order soon` : "In Stock";
  } else if (!isApproved) {
    message = "Product currently not available for purchase";
  }

  return {
    productId: row.id,
    inStock: stock > 0,
    stockQuantity: stock,
    sellable: isAvailable,
    minOrderQuantity: parseInt(row.min_order_qty || 1, 10),
    availabilityMessage: message,
    estimatedDelivery: "14-45 mins Express Delivery"
  };
};

/**
 * 6. GET /api/v1/catalog/products/:id/variants
 * Variant matrix for a product
 */
exports.getProductVariants = async (id) => {
  if (!isValidUuid(id)) return [];

  const listingRes = await pool.query(`
    SELECT id, master_catalog_id, unit, sell_price, mrp, stock_qty, sku
    FROM seller_listings
    WHERE id = $1 AND is_active = true AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL}
  `, [id]);

  if (listingRes.rows.length === 0) return [];
  return fetchProductVariantsForListing(listingRes.rows[0]);
};

/**
 * 7. GET /api/v1/catalog/products/:id/price
 * Price and discount breakdown
 */
exports.getProductPrice = async (id) => {
  if (!isValidUuid(id)) return null;
  const res = await pool.query(`
    SELECT id, sell_price, mrp
    FROM seller_listings
    WHERE id = $1 AND is_active = true AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL}
  `, [id]);

  if (res.rows.length === 0) return null;
  const sellPrice = parseFloat(res.rows[0].sell_price);
  const mrp = parseFloat(res.rows[0].mrp || sellPrice);
  const discountAmount = mrp > sellPrice ? mrp - sellPrice : 0;
  const discountPercent = mrp > sellPrice ? Math.round((discountAmount / mrp) * 100) : 0;

  return {
    productId: id,
    currency: "INR",
    price: sellPrice,
    mrp: mrp,
    discountAmount: parseFloat(discountAmount.toFixed(2)),
    discountPercent,
    taxInclusive: true
  };
};

/**
 * 8. GET /api/v1/catalog/products/:id/media
 * Product media and gallery
 */
exports.getProductMedia = async (id) => {
  if (!isValidUuid(id)) return [];
  const res = await pool.query(`
    SELECT
      pi.id,
      pi.image_url as url,
      pi.thumbnail_url,
      pi.is_primary,
      pi.alt_text,
      'image' as media_type
    FROM product_images pi
    WHERE pi.product_id = $1
    ORDER BY pi.is_primary DESC, pi.display_order ASC
  `, [id]);

  if (res.rows.length > 0) return res.rows;

  // Fallback to title based image or placeholder
  const listingRes = await pool.query('SELECT title FROM seller_listings WHERE id = $1', [id]);
  if (listingRes.rows.length === 0) return [];
  const title = listingRes.rows[0].title;
  return [
    {
      id: "media-1",
      url: `/product_images/${title.toLowerCase().trim()}.jpeg`,
      thumbnail_url: `/product_images/${title.toLowerCase().trim()}.jpeg`,
      is_primary: true,
      alt_text: title,
      media_type: "image"
    },
    {
      id: "media-2",
      url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80',
      thumbnail_url: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&q=80',
      is_primary: false,
      alt_text: `${title} gallery view`,
      media_type: "image"
    }
  ];
};

/**
 * 9. GET /api/v1/catalog/products/:id/specifications
 * Normalized specifications
 */
exports.getProductSpecifications = async (id) => {
  if (!isValidUuid(id)) return null;
  const res = await pool.query(`
    SELECT 
      sl.brand_tag, 
      sl.unit, 
      sl.sku, 
      sl.barcode, 
      c.name as category_name,
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as original_seller_name
    FROM seller_listings sl
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    WHERE sl.id = $1 AND sl.is_active = true AND ${ELIGIBLE_LISTING_STATUS_SQL}
  `, [id]);

  if (res.rows.length === 0) return null;
  const row = res.rows[0];

  const specsList = [
    { key: "Brand", value: row.brand_tag || "Verified Brand" },
    { key: "Unit / Pack Size", value: row.unit || "Pack" },
    { key: "SKU", value: row.sku || "N/A" },
    { key: "Category", value: row.category_name || "General" },
    { key: "Country of Origin", value: "India" },
    { key: "Quality Guarantee", value: "100% Quality Inspected" },
    { key: "Storage Condition", value: "Store in a cool, dry place" }
  ];

  if (row.original_seller_name) {
    specsList.push({ key: "Original Manufacturer / Source", value: row.original_seller_name });
  }

  return {
    productId: id,
    specifications: specsList
  };
};

/**
 * 10. GET /api/v1/catalog/products/:id/frequently-bought-together
 * Bundle recommendations
 */
exports.getFrequentlyBoughtTogether = async (id) => {
  if (!isValidUuid(id)) return { mainProduct: null, bundleItems: [], comboPrice: 0 };
  const current = await pool.query('SELECT category_id, sell_price, title FROM seller_listings WHERE id = $1', [id]);
  if (current.rows.length === 0) return { mainProduct: null, bundleItems: [], comboPrice: 0 };

  const main = current.rows[0];
  const relatedRes = await pool.query(`
    SELECT sl.id, sl.title as name, sl.sell_price as price, sl.mrp
    FROM seller_listings sl
    WHERE sl.id != $1
      AND sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
    LIMIT 2
  `, [id]);

  const bundleItems = relatedRes.rows.map(r => ({
    id: r.id,
    name: r.name,
    price: parseFloat(r.price),
    mrp: parseFloat(r.mrp || r.price)
  }));

  const mainPrice = parseFloat(main.sell_price);
  const bundleSum = bundleItems.reduce((acc, it) => acc + it.price, mainPrice);
  const comboPrice = parseFloat((bundleSum * 0.95).toFixed(2)); // 5% bundle discount

  return {
    mainProductId: id,
    bundleItems,
    regularTotal: parseFloat(bundleSum.toFixed(2)),
    comboPrice,
    savings: parseFloat((bundleSum - comboPrice).toFixed(2))
  };
};

/**
 * 11. GET /api/v1/catalog/search
 * Product search with facets & pagination
 */
exports.searchProducts = async (qOrFilters = {}, pageArg = 1, limitArg = 20, filtersArg = {}, sortByArg = 'relevance') => {
  let q, page, limit, category, categories, storeId, storeName, minPrice, maxPrice, brand, minRating, inStockOnly, sortBy, sortOrder;

  if (typeof qOrFilters === 'object' && qOrFilters !== null) {
    q = qOrFilters.q || '';
    page = parseInt(qOrFilters.page) || 1;
    limit = parseInt(qOrFilters.limit) || 20;
    category = qOrFilters.category || null;
    categories = Array.isArray(qOrFilters.categories) ? qOrFilters.categories : [];
    storeId = qOrFilters.storeId || qOrFilters.store_id || qOrFilters.store || null;
    storeName = qOrFilters.storeName || null;
    minPrice = qOrFilters.minPrice !== undefined && qOrFilters.minPrice !== null && qOrFilters.minPrice !== '' ? parseFloat(qOrFilters.minPrice) : null;
    maxPrice = qOrFilters.maxPrice !== undefined && qOrFilters.maxPrice !== null && qOrFilters.maxPrice !== '' ? parseFloat(qOrFilters.maxPrice) : null;
    brand = qOrFilters.brand || null;
    minRating = qOrFilters.minRating ? parseFloat(qOrFilters.minRating) : null;
    inStockOnly = qOrFilters.inStockOnly === true || qOrFilters.inStockOnly === 'true';
    sortBy = qOrFilters.sortBy || null;
    sortOrder = qOrFilters.sortOrder || null;
  } else {
    q = qOrFilters || '';
    page = parseInt(pageArg) || 1;
    limit = parseInt(limitArg) || 20;
    category = filtersArg.category || null;
    categories = Array.isArray(filtersArg.categories) ? filtersArg.categories : [];
    storeId = filtersArg.storeId || filtersArg.store_id || filtersArg.store || null;
    storeName = filtersArg.storeName || null;
    minPrice = filtersArg.minPrice !== undefined && filtersArg.minPrice !== null && filtersArg.minPrice !== '' ? parseFloat(filtersArg.minPrice) : null;
    maxPrice = filtersArg.maxPrice !== undefined && filtersArg.maxPrice !== null && filtersArg.maxPrice !== '' ? parseFloat(filtersArg.maxPrice) : null;
    brand = filtersArg.brand || null;
    minRating = filtersArg.minRating ? parseFloat(filtersArg.minRating) : null;
    inStockOnly = filtersArg.inStockOnly === true || filtersArg.inStockOnly === 'true';
    sortBy = sortByArg || 'relevance';
    sortOrder = filtersArg.sortOrder || null;
  }

  const offset = (page - 1) * limit;
  let whereClause = ` WHERE sl.is_active = true AND ${ELIGIBLE_LISTING_STATUS_SQL}`;
  const params = [];
  let paramIdx = 1;

  if (storeId) {
    whereClause += ` AND (sl.store_id::text = $${paramIdx} OR st.id::text = $${paramIdx})`;
    paramIdx++;
    params.push(String(storeId));
  }

  if (q) {
    whereClause += ` AND (sl.title ILIKE $${paramIdx} OR c.name ILIKE $${paramIdx} OR c.slug ILIKE $${paramIdx} OR st.store_name ILIKE $${paramIdx} OR sl.brand_tag ILIKE $${paramIdx} OR orig_st.store_name ILIKE $${paramIdx} OR pp_st.store_name ILIKE $${paramIdx} OR mfg_u.company_name ILIKE $${paramIdx})`;
    paramIdx++;
    params.push(`%${q}%`);
  }

  if (storeName) {
    whereClause += ` AND st.store_name ILIKE $${paramIdx++}`;
    params.push(`%${storeName}%`);
  }

  if (category) {
    whereClause += ` AND ${buildCategoryDescendantsSql(`id::text = $${paramIdx} OR LOWER(slug) = LOWER($${paramIdx})`)}`;
    paramIdx++;
    params.push(String(category));
  }

  if (categories && categories.length > 0) {
    whereClause += ` AND ${buildCategoryDescendantsSql(`name = ANY($${paramIdx}) OR slug = ANY($${paramIdx})`)}`;
    paramIdx++;
    params.push(categories);
  }

  if (minPrice !== null && !isNaN(minPrice)) {
    whereClause += ` AND sl.sell_price >= $${paramIdx++}`;
    params.push(minPrice);
  }

  if (maxPrice !== null && !isNaN(maxPrice)) {
    whereClause += ` AND sl.sell_price <= $${paramIdx++}`;
    params.push(maxPrice);
  }

  if (brand) {
    whereClause += ` AND sl.brand_tag ILIKE $${paramIdx++}`;
    params.push(`%${brand}%`);
  }

  if (minRating !== null && !isNaN(minRating)) {
    whereClause += ` AND sl.rating >= $${paramIdx++}`;
    params.push(minRating);
  }

  if (inStockOnly) {
    whereClause += ` AND sl.stock_qty > 0`;
  }

  // Count total matches for accurate pagination
  const countQuery = `
    SELECT COUNT(*) as total
    FROM seller_listings sl
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    ${whereClause}
  `;
  const countRes = await pool.query(countQuery, params);
  const total = parseInt(countRes.rows[0]?.total || 0, 10);

  let query = `
    SELECT
      sl.id,
      sl.title as name,
      sl.sell_price as price,
      sl.mrp,
      sl.rating,
      sl.review_count as reviews,
      sl.store_id,
      sl.stock_qty,
      st.id as "storeId",
      COALESCE(st.store_name, 'AgroFoods') as "sellerName",
      COALESCE(st.store_name, 'AgroFoods') as "storeName",
      COALESCE(st.rating, 5.0) as "sellerRating",
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80') as image,
      sl.is_active as status,
      c.slug as category_slug,
      c.name as category_name,
      sl.original_listing_id,
      sl.manufacturer_product_id,
      CASE 
        WHEN sl.original_listing_id IS NOT NULL OR sl.manufacturer_product_id IS NOT NULL OR pp.id IS NOT NULL THEN true
        ELSE false
      END as "isResellerProduct",
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as "originalSellerName",
      COALESCE(orig_st.id, pp_st.id) as "originalStoreId",
      COALESCE(orig_st.city, pp_st.city, mfg_u.city) as "originalSellerCity",
      COALESCE(orig_sl.brand_tag, mfg_p.product_name) as "originalBrand"
    FROM seller_listings sl
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    ${whereClause}
  `;

  const effectiveSort = sortOrder || sortBy;
  switch (effectiveSort) {
    case 'Price: Low to High':
    case 'price_asc':
      query += ` ORDER BY sl.sell_price ASC`;
      break;
    case 'Price: High to Low':
    case 'price_desc':
      query += ` ORDER BY sl.sell_price DESC`;
      break;
    case 'Customer Rating':
    case 'rating_desc':
      query += ` ORDER BY sl.rating DESC NULLS LAST`;
      break;
    case 'relevance':
    default:
      query += ` ORDER BY sl.id DESC`;
      break;
  }

  const dataParams = [...params, limit, offset];
  query += ` LIMIT $${paramIdx++} OFFSET $${paramIdx++}`;

  const res = await pool.query(query, dataParams);

  const data = res.rows.map(row => {
    const price = parseFloat(row.price);
    const mrp = parseFloat(row.mrp);
    const stockQty = parseInt(row.stock_qty || 0, 10);
    return {
      ...row,
      isResellerProduct: Boolean(row.isResellerProduct),
      originalSellerName: row.originalSellerName || null,
      originalStoreId: row.originalStoreId || null,
      originalSellerCity: row.originalSellerCity || null,
      originalBrand: row.originalBrand || null,
      status: row.status ? 'PUBLISHED' : 'HIDDEN',
      price,
      mrp,
      rating: parseFloat(row.rating || 4.5),
      sellerRating: parseFloat(row.sellerRating || 5.0),
      stock_qty: stockQty,
      in_stock: stockQty > 0,
      discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0
    };
  });

  return { data, total };
};

/**
 * 12. GET /api/v1/catalog/search/suggestions
 * Autocomplete product and category suggestions
 */
exports.getSearchSuggestions = async (q = '') => {
  const queryText = (q || '').trim();
  if (!queryText) return [];

  const res = await pool.query(`
    SELECT DISTINCT title as suggestion
    FROM seller_listings
    WHERE is_active = true
      AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL}
      AND title ILIKE $1
    UNION
    SELECT DISTINCT name as suggestion
    FROM categories
    WHERE name ILIKE $1 OR slug ILIKE $1
    LIMIT 6
  `, [`%${queryText}%`]);
  return res.rows.map(r => r.suggestion);
};

/**
 * 13. GET /api/v1/catalog/search/filters
 * Dynamic search facets
 */
exports.getSearchFilters = async (q = '') => {
  const categories = await exports.getCategories();
  const brands = await exports.getBrands();
  let brandNames = brands.map(b => b.name);

  // Query all active distinct brand tags directly from live database listings
  try {
    const listingBrandsRes = await pool.query(`
      SELECT DISTINCT TRIM(brand_tag) as brand
      FROM seller_listings
      WHERE brand_tag IS NOT NULL AND TRIM(brand_tag) <> '' AND is_active = true AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL}
      ORDER BY brand ASC
    `);
    const listingBrands = listingBrandsRes.rows.map(r => r.brand);
    brandNames = Array.from(new Set([...brandNames, ...listingBrands])).filter(Boolean).sort();
  } catch (err) {
    console.warn('Could not query listing brand tags:', err.message);
  }

  // Real database dynamic price ranges
  let priceRanges = [
    { label: "Under ₹50", min: 0, max: 50 },
    { label: "₹50 to ₹100", min: 50, max: 100 },
    { label: "Above ₹100", min: 100, max: 1000 }
  ];
  try {
    const priceStatsRes = await pool.query(`
      SELECT MIN(sell_price) as min_p, MAX(sell_price) as max_p
      FROM seller_listings
      WHERE is_active = true AND sell_price > 0 AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL}
    `);
    if (priceStatsRes.rows.length > 0 && priceStatsRes.rows[0].min_p !== null) {
      const minP = Math.floor(parseFloat(priceStatsRes.rows[0].min_p));
      const maxP = Math.ceil(parseFloat(priceStatsRes.rows[0].max_p));
      if (maxP > 50) {
        const midP = Math.round((50 + maxP) / 2);
        priceRanges = [
          { label: "Under ₹50", min: 0, max: 50 },
          { label: `₹50 to ₹${midP}`, min: 50, max: midP },
          { label: `Above ₹${midP}`, min: midP, max: maxP }
        ];
      }
    }
  } catch (err) {
    // fallback to standard ranges
  }

  return {
    categories,
    brands: brandNames,
    priceRanges,
    ratings: [4, 3, 2, 1],
    availability: ["In Stock", "All Items"]
  };
};

/**
 * 14. GET /api/v1/catalog/search/popular
 * Dynamic popular & trending searches from database
 */
exports.getPopularSearches = async () => {
  const terms = new Set();

  // 1. Check recently submitted high-relevance search queries persisted in PostgreSQL
  try {
    const fbRes = await queryWithSearchFeedbackTable(`
      SELECT TRIM(query) as query
      FROM search_feedback
      WHERE query IS NOT NULL
        AND LENGTH(TRIM(query)) BETWEEN 2 AND 30
      GROUP BY TRIM(query)
      ORDER BY MAX(created_at) DESC
      LIMIT 3
    `);
    for (const r of fbRes.rows) {
      if (r.query && terms.size < 3) {
        terms.add(r.query);
      }
    }
  } catch (err) {
    console.warn('Failed to query search_feedback for popular searches:', err.message);
  }

  try {
    // 2. Fetch top active brands directly from approved seller listings
    const brandsRes = await pool.query(`
      SELECT brand_tag, COUNT(*) as cnt
      FROM seller_listings
      WHERE brand_tag IS NOT NULL AND TRIM(brand_tag) != '' AND is_active = true AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL}
      GROUP BY brand_tag
      ORDER BY cnt DESC
      LIMIT 4
    `);
    for (const r of brandsRes.rows) {
      if (r.brand_tag) terms.add(r.brand_tag.trim());
    }
  } catch (err) {
    console.warn('Failed to query brands for popular searches:', err.message);
  }

  try {
    // 3. Fetch top root grocery categories from PostgreSQL
    const catRes = await pool.query(`
      SELECT name
      FROM categories
      WHERE parent_id IS NULL AND is_active = true
      ORDER BY id ASC
      LIMIT 4
    `);
    for (const r of catRes.rows) {
      if (r.name) terms.add(r.name.trim());
    }
  } catch (err) {
    console.warn('Failed to query categories for popular searches:', err.message);
  }

  try {
    // 4. Fetch concise top-rated active product names
    const prodRes = await pool.query(`
      SELECT title
      FROM seller_listings
      WHERE is_active = true AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL} AND title IS NOT NULL AND LENGTH(title) <= 28
      ORDER BY rating DESC NULLS LAST, review_count DESC NULLS LAST
      LIMIT 3
    `);
    for (const r of prodRes.rows) {
      if (r.title) terms.add(r.title.trim());
    }
  } catch (err) {
    console.warn('Failed to query products for popular searches:', err.message);
  }

  // Graceful fallback if database returns empty
  if (terms.size === 0) {
    return ["Fresh Milk", "Dairy & Eggs", "Amul", "Atta", "Cooking Oil", "Snacks"];
  }

  return Array.from(terms).slice(0, 8);
};

/**
 * 15. POST /api/v1/catalog/search/feedback
 * Record search relevance feedback
 */
exports.recordSearchFeedback = async (body = {}) => {
  const queryText = String(body.query || '').trim().slice(0, 255);
  const rawClickedId = body.clickedId || body.clickedProductId || null;
  const clickedListingId = isValidUuid(String(rawClickedId || '')) ? String(rawClickedId).trim() : null;
  const parsedRating = body.rating !== undefined && body.rating !== null ? parseInt(body.rating, 10) : 5;
  const rating = Number.isFinite(parsedRating) ? Math.min(5, Math.max(1, parsedRating)) : 5;
  const helpful = body.helpful !== undefined && body.helpful !== null ? Boolean(body.helpful) : null;

  await queryWithSearchFeedbackTable(
    `INSERT INTO search_feedback (query, clicked_listing_id, rating, helpful, created_at)
     VALUES ($1, $2, $3, $4, NOW())`,
    [queryText, clickedListingId, rating, helpful]
  );

  const countRes = await queryWithSearchFeedbackTable(`SELECT COUNT(*)::int AS count FROM search_feedback`);
  const count = countRes.rows[0]?.count ?? 1;
  return { recorded: true, count };
};

/**
 * 16. GET /api/v1/catalog/filters
 * Category/brand/price/rating filter facets
 */
exports.getFilters = async () => {
  return exports.getSearchFilters();
};

/**
 * 17. GET /api/v1/catalog/categories
 * List customer-visible categories
 */
exports.getCategories = async () => {
  const res = await pool.query(`
    SELECT id, name, slug, icon_class, image_url, parent_id
    FROM categories
    WHERE is_active = true
    ORDER BY display_order ASC, id ASC
  `);
  return res.rows;
};

/**
 * 18. GET /api/v1/catalog/categories/tree
 * Full category navigation tree
 */
exports.getCategoryTree = async () => {
  const all = await exports.getCategories();
  const map = new Map();
  const roots = [];

  all.forEach(c => map.set(c.id, { ...c, children: [] }));
  all.forEach(c => {
    if (c.parent_id && map.has(c.parent_id)) {
      map.get(c.parent_id).children.push(map.get(c.id));
    } else {
      roots.push(map.get(c.id));
    }
  });

  return roots;
};

/**
 * 19. GET /api/v1/catalog/categories/:id/children
 * Get child categories
 */
exports.getCategoryChildren = async (parentId) => {
  if (!/^\d+$/.test(String(parentId || '').trim())) return [];
  const res = await pool.query(`
    SELECT id, name, slug, icon_class, image_url, parent_id
    FROM categories
    WHERE parent_id = $1 AND is_active = true
    ORDER BY display_order ASC, id ASC
  `, [Number(parentId)]);
  return res.rows;
};

/**
 * 20. GET /api/v1/catalog/categories/:slug/products
 * Products in category
 */
exports.getProductsByCategory = async (slug) => {
  const res = await pool.query(`
    SELECT
      sl.id,
      sl.title as name,
      sl.sell_price as price,
      sl.mrp,
      sl.rating,
      sl.review_count as reviews,
      sl.stock_qty,
      sl.store_id,
      st.id as "storeId",
      COALESCE(st.store_name, 'AgroFoods') as "sellerName", 
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://via.placeholder.com/150') as image, 
      sl.is_active as status,
      sl.original_listing_id,
      sl.manufacturer_product_id,
      CASE 
        WHEN sl.original_listing_id IS NOT NULL OR sl.manufacturer_product_id IS NOT NULL OR pp.id IS NOT NULL THEN true
        ELSE false
      END as "isResellerProduct",
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as "originalSellerName",
      COALESCE(orig_st.id, pp_st.id) as "originalStoreId",
      COALESCE(orig_st.city, pp_st.city, mfg_u.city) as "originalSellerCity",
      COALESCE(orig_sl.brand_tag, mfg_p.product_name) as "originalBrand"
    FROM seller_listings sl
    JOIN categories c ON sl.category_id = c.id
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    WHERE sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
      AND ${buildCategoryDescendantsSql('LOWER(slug) = LOWER($1) OR id::text = $1')}
    LIMIT 20
  `, [slug]);

  return res.rows.map(row => {
    const price = parseFloat(row.price);
    const mrp = parseFloat(row.mrp || row.price);
    const stockQty = parseInt(row.stock_qty || 0, 10);
    return {
      ...row,
      isResellerProduct: Boolean(row.isResellerProduct),
      originalSellerName: row.originalSellerName || null,
      originalStoreId: row.originalStoreId || null,
      originalSellerCity: row.originalSellerCity || null,
      originalBrand: row.originalBrand || null,
      status: row.status ? 'PUBLISHED' : 'HIDDEN',
      price,
      mrp,
      stock_qty: stockQty,
      in_stock: stockQty > 0,
      rating: parseFloat(row.rating || 4.5),
      discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0
    };
  });
};

/**
 * 21. GET /api/v1/catalog/brands
 * Customer-visible brands
 */
exports.getBrands = async () => {
  try {
    const res = await pool.query(`
      SELECT id, name, slug, logo_url, description
      FROM brands
      WHERE is_active = true
      ORDER BY name ASC
    `);
    if (res.rows.length > 0) return res.rows;
  } catch (err) {
    // If brands table is unpopulated, query distinct brand_tag from approved listings
  }

  const distinctRes = await pool.query(`
    SELECT DISTINCT brand_tag as name, LOWER(brand_tag) as slug
    FROM seller_listings
    WHERE brand_tag IS NOT NULL AND is_active = true AND ${ELIGIBLE_BARE_LISTING_STATUS_SQL}
  `);

  return distinctRes.rows.map((b, i) => ({
    id: `brand-${i + 1}`,
    name: b.name,
    slug: b.slug,
    logo_url: "https://via.placeholder.com/100?text=" + encodeURIComponent(b.name)
  }));
};

/**
 * 22. GET /api/v1/catalog/brands/:slug/products
 * Products for brand
 */
exports.getBrandProducts = async (slug) => {
  const res = await pool.query(`
    SELECT
      sl.id,
      sl.title as name,
      sl.sell_price as price,
      sl.mrp,
      sl.rating,
      sl.stock_qty,
      st.store_name as "sellerName", 
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://via.placeholder.com/150') as image,
      sl.original_listing_id,
      sl.manufacturer_product_id,
      CASE 
        WHEN sl.original_listing_id IS NOT NULL OR sl.manufacturer_product_id IS NOT NULL OR pp.id IS NOT NULL THEN true
        ELSE false
      END as "isResellerProduct",
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as "originalSellerName",
      COALESCE(orig_st.id, pp_st.id) as "originalStoreId",
      COALESCE(orig_st.city, pp_st.city, mfg_u.city) as "originalSellerCity",
      COALESCE(orig_sl.brand_tag, mfg_p.product_name) as "originalBrand"
    FROM seller_listings sl
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    WHERE LOWER(sl.brand_tag) = LOWER($1)
      AND sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
    LIMIT 20
  `, [slug]);

  return res.rows.map(r => ({
    ...r,
    isResellerProduct: Boolean(r.isResellerProduct),
    originalSellerName: r.originalSellerName || null,
    originalStoreId: r.originalStoreId || null,
    originalSellerCity: r.originalSellerCity || null,
    originalBrand: r.originalBrand || null,
    price: parseFloat(r.price),
    mrp: parseFloat(r.mrp || r.price),
    rating: parseFloat(r.rating || 4.5),
    stock_qty: parseInt(r.stock_qty || 0, 10)
  }));
};

/**
 * Query Admin Marketing Banners (adab/marketing/banners)
 * Source table: admin_banners (Migration 003_add_cloudinary_support.sql)
 */
exports.getAdminBanners = async () => {
  try {
    const res = await pool.query(`
      SELECT 
        id, 
        title, 
        target_screen, 
        target_url, 
        image_url, 
        image_public_id, 
        display_order
      FROM admin_banners
      WHERE is_active = true
        AND (start_date IS NULL OR start_date <= NOW())
        AND (end_date IS NULL OR end_date >= NOW())
      ORDER BY display_order ASC, created_at DESC
    `);
    if (res.rows && res.rows.length > 0) {
      return res.rows.map(r => ({
        id: String(r.id),
        title: r.title,
        target_screen: r.target_screen || 'offers',
        target_url: r.target_url,
        image_url: r.image_url,
        image: r.image_url,
        image_public_id: r.image_public_id,
        display_order: r.display_order
      }));
    }
  } catch (err) {
    // If admin_banners table does not exist or fails, fallback safely
    console.warn('[CATALOG] admin_banners query fallback:', err.message);
  }

  return [
    {
      id: "banner-1",
      title: "Express 14-45 Mins Hyperlocal Grocery",
      subtitle: "Fresh daily produce directly from certified local merchants",
      badge: "Guaranteed SLA",
      image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80",
      image_url: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1200&q=80",
      target_screen: "browse"
    },
    {
      id: "banner-2",
      title: "Exclusive Weekend Merchant Offers",
      subtitle: "Up to 50% discount on groceries, packaged snacks & beverages",
      badge: "Weekend Special",
      image: "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=1200&q=80",
      image_url: "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?auto=format&fit=crop&w=1200&q=80",
      target_screen: "offers"
    }
  ];
};

exports.getBanners = exports.getAdminBanners;

/**
 * 23. GET /api/v1/catalog/home
 * Home page merchandising blocks
 */
exports.getHome = async () => {
  const [adminBanners, recommended, categories, rawDeals, stores] = await Promise.all([
    exports.getAdminBanners(),
    exports.getRecommendedProducts(),
    exports.getCategories(),
    exports.getDeals(),
    exports.getSellers()
  ]);

  const dealsList = Array.isArray(rawDeals) ? rawDeals : (rawDeals?.deals || []);

  // Query active promotional banners dynamically from admin_banners table in PostgreSQL,
  // preserving getAdminBanners() fallback banners if no active DB banners exist.
  let banners = Array.isArray(adminBanners) ? adminBanners : [];
  try {
    const bannersRes = await pool.query(`
      SELECT 
        id, 
        title, 
        target_screen, 
        target_url, 
        image_url as image,
        image_url,
        image_public_id,
        display_order
      FROM admin_banners
      WHERE is_active = true
        AND (start_date IS NULL OR start_date <= NOW())
        AND (end_date IS NULL OR end_date >= NOW())
      ORDER BY display_order ASC, created_at DESC
    `);
    if (bannersRes.rows && bannersRes.rows.length > 0) {
      banners = bannersRes.rows;
    }
  } catch (err) {
    console.warn('Could not query admin_banners:', err.message);
  }

  return {
    banners,
    categories: categories.filter(c => c.parent_id === null || c.parent_id === undefined).slice(0, 12),
    recommended,
    deals: dealsList.slice(0, 4),
    featuredStores: stores.slice(0, 4)
  };
};

/**
 * 24. GET /api/v1/catalog/recommended
 * Recommended products
 */
exports.getRecommendedProducts = async () => {
  const res = await pool.query(`
    SELECT
      sl.id,
      sl.title as name,
      sl.sell_price as price,
      sl.mrp,
      sl.stock_qty,
      sl.rating,
      sl.review_count as reviews,
      st.id as "storeId",
      COALESCE(st.store_name, 'Shabbir Kirana Store') as "sellerName",
      COALESCE(st.store_name, 'Shabbir Kirana Store') as "storeName",
      COALESCE(st.rating, 5.0) as "sellerRating",
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://via.placeholder.com/150') as image,
      sl.is_active as status,
      c.slug as category_slug,
      c.name as category_name,
      sl.original_listing_id,
      sl.manufacturer_product_id,
      CASE 
        WHEN sl.original_listing_id IS NOT NULL OR sl.manufacturer_product_id IS NOT NULL OR pp.id IS NOT NULL THEN true
        ELSE false
      END as "isResellerProduct",
      COALESCE(orig_st.store_name, pp_st.store_name, mfg_u.company_name, mfg_u.owner_name) as "originalSellerName",
      COALESCE(orig_st.id, pp_st.id) as "originalStoreId",
      COALESCE(orig_st.city, pp_st.city, mfg_u.city) as "originalSellerCity",
      COALESCE(orig_sl.brand_tag, mfg_p.product_name) as "originalBrand"
    FROM seller_listings sl
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN seller_listings orig_sl ON sl.original_listing_id = orig_sl.id
    LEFT JOIN stores orig_st ON orig_sl.store_id = orig_st.id
    LEFT JOIN partner_packs pp ON (pp.store_id = sl.store_id AND (pp.source_listing_id = sl.original_listing_id OR pp.source_listing_id = sl.id))
    LEFT JOIN stores pp_st ON pp.source_brand_store_id = pp_st.id
    LEFT JOIN manage_manufacturer_products mfg_p ON sl.manufacturer_product_id = mfg_p.id
    LEFT JOIN manage_b_to_b_userdetail mfg_u ON mfg_p.manufacturer_id = mfg_u.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    WHERE sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
    LIMIT 10
  `);

  return res.rows.map(row => {
    const price = parseFloat(row.price);
    const mrp = parseFloat(row.mrp);
    const stockQty = parseInt(row.stock_qty || 0, 10);
    return {
      ...row,
      isResellerProduct: Boolean(row.isResellerProduct),
      originalSellerName: row.originalSellerName || null,
      originalStoreId: row.originalStoreId || null,
      originalSellerCity: row.originalSellerCity || null,
      originalBrand: row.originalBrand || null,
      status: row.status ? 'PUBLISHED' : 'HIDDEN',
      price,
      mrp,
      rating: parseFloat(row.rating || 4.5),
      sellerRating: parseFloat(row.sellerRating || 5.0),
      stock_qty: stockQty,
      in_stock: stockQty > 0,
      discount: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0
    };
  });
};

/**
 * 25. GET /api/v1/catalog/deals
 * Active platform & seller deals from canonical tables:
 * products, product_variants, seller_listings, categories, brands
 */
exports.getDeals = async (filters = {}) => {
  const {
    category,
    search,
    min_discount,
    sort = 'discount_desc',
    page,
    limit
  } = filters;

  const conditions = [
    `sl.is_active = true`,
    ELIGIBLE_LISTING_STATUS_SQL
  ];
  const params = [];
  let paramIndex = 1;

  if (category && category !== 'ALL') {
    conditions.push(`(c.slug = $${paramIndex} OR c.id::text = $${paramIndex})`);
    params.push(category);
    paramIndex++;
  }

  if (search && search.trim()) {
    conditions.push(`(
      sl.title ILIKE $${paramIndex}
      OR c.name ILIKE $${paramIndex}
      OR COALESCE(b.name, sl.brand_tag, '') ILIKE $${paramIndex}
      OR COALESCE(st.store_name, '') ILIKE $${paramIndex}
    )`);
    params.push(`%${search.trim()}%`);
    paramIndex++;
  }

  if (min_discount !== undefined && min_discount !== null && min_discount !== '' && !isNaN(Number(min_discount))) {
    conditions.push(`(sl.mrp > sl.sell_price AND ROUND(((sl.mrp - sl.sell_price) / sl.mrp) * 100) >= $${paramIndex})`);
    params.push(Number(min_discount));
    paramIndex++;
  }

  // Sorting
  let orderBy = `((sl.mrp - sl.sell_price) / NULLIF(sl.mrp, 0)) DESC NULLS LAST`;
  if (sort === 'price_asc') {
    orderBy = `sl.sell_price ASC`;
  } else if (sort === 'price_desc') {
    orderBy = `sl.sell_price DESC`;
  } else if (sort === 'rating_desc') {
    orderBy = `COALESCE(sl.rating, 5.0) DESC`;
  }

  // Count total matching deals
  const countQuery = `
    SELECT COUNT(*) as total
    FROM seller_listings sl
    LEFT JOIN products p ON sl.master_catalog_id = p.id
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN brands b ON p.brand_id = b.id
    LEFT JOIN stores st ON sl.store_id = st.id
    WHERE ${conditions.join(' AND ')}
  `;
  const countRes = await pool.query(countQuery, params);
  const total = parseInt(countRes.rows[0]?.total || 0, 10);

  let paginationClause = '';
  let parsedPage = page ? Math.max(1, parseInt(page, 10)) : 1;
  let parsedLimit = limit ? Math.max(1, Math.min(100, parseInt(limit, 10))) : 50;

  if (page || limit) {
    const offset = (parsedPage - 1) * parsedLimit;
    paginationClause = `LIMIT ${parsedLimit} OFFSET ${offset}`;
  }

  const query = `
    SELECT
      sl.id,
      sl.id as listing_id,
      sl.title,
      sl.sell_price as price,
      sl.mrp,
      sl.stock_qty,
      sl.unit,
      sl.sku,
      sl.min_order_qty,
      sl.rating,
      sl.review_count,
      sl.approval_status,
      sl.is_active,
      sl.store_id,
      COALESCE(st.store_name, 'AgroFoods') as store_name,
      COALESCE(st.rating, 5.0) as store_rating,
      c.id as category_id,
      c.name as category_name,
      c.slug as category_slug,
      p.id as product_id,
      p.description as product_description,
      b.id as brand_id,
      COALESCE(b.name, sl.brand_tag, 'Fresh Farms') as brand_name,
      pv.variant_name,
      pv.pack_size,
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80') as image
    FROM seller_listings sl
    LEFT JOIN products p ON sl.master_catalog_id = p.id
    LEFT JOIN product_variants pv ON pv.product_id = p.id OR pv.sku = sl.sku
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN brands b ON p.brand_id = b.id
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderBy}
    ${paginationClause}
  `;

  const res = await pool.query(query, params);
  const deals = res.rows.map((row) => {
    const price = parseFloat(row.price);
    const mrp = parseFloat(row.mrp);
    const discountPercent = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
    const discountAmount = mrp > price ? parseFloat((mrp - price).toFixed(2)) : 0;
    const stockQty = parseInt(row.stock_qty || 0, 10);
    const minOrderQty = parseFloat(row.min_order_qty || 1);
    const code = discountPercent > 0 ? `SAVE${discountPercent}` : 'SPECIALDEAL';

    return {
      id: row.id,
      listing_id: row.id,
      productId: row.product_id || row.id,
      title: row.title,
      description: row.product_description || `Fresh & verified deal directly from ${row.store_name}. Guaranteed best price on ADAB Marketplace.`,
      discount: discountPercent > 0 ? `${discountPercent}% OFF` : 'Special Value',
      discountPercent,
      discountAmount,
      price,
      mrp,
      code,
      featured: discountPercent >= 10,
      categorySlug: row.category_slug || 'all-deals',
      categoryName: row.category_name || 'General Deals',
      brandName: row.brand_name,
      sellerName: row.store_name,
      sellerRating: parseFloat(row.store_rating || 5.0),
      storeId: row.store_id,
      unit: row.unit || 'Pack',
      sku: row.sku,
      minOrder: Math.round(price * minOrderQty),
      minOrderQty,
      stock_qty: stockQty,
      in_stock: stockQty > 0,
      validTill: '31 Oct 2026',
      deliveryEstimate: '14-45 mins Express Delivery available',
      returnPolicy: '7 Days Returnable',
      image: row.image,
      rating: parseFloat(row.rating || 4.8),
      reviews: parseInt(row.review_count || 12, 10)
    };
  });

  return {
    deals,
    pagination: {
      page: parsedPage,
      limit: parsedLimit,
      total,
      totalPages: Math.ceil(total / parsedLimit) || 1
    }
  };
};

/**
 * 26. GET /api/v1/catalog/deals/featured
 * Featured deals (highest savings >= 10%)
 */
exports.getFeaturedDeals = async () => {
  const result = await exports.getDeals();
  const deals = Array.isArray(result) ? result : (result.deals || []);
  return deals.filter(d => d.featured);
};

/**
 * 27. GET /api/v1/catalog/deals/categories
 * Deal categories with deal counts
 */
exports.getDealCategories = async () => {
  const res = await pool.query(`
    SELECT DISTINCT c.id, c.name, c.slug, COUNT(sl.id) as deal_count
    FROM categories c
    JOIN seller_listings sl ON sl.category_id = c.id
    WHERE sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
    GROUP BY c.id, c.name, c.slug
    ORDER BY deal_count DESC
  `);
  return res.rows.map(r => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    count: parseInt(r.deal_count, 10)
  }));
};

/**
 * 28. GET /api/v1/catalog/deals/:id
 * Single deal detail with strict approval gate
 */
exports.getDealById = async (id) => {
  if (!isValidUuid(id)) return null;

  const query = `
    SELECT
      sl.id,
      sl.id as listing_id,
      sl.title,
      sl.sell_price as price,
      sl.mrp,
      sl.stock_qty,
      sl.unit,
      sl.sku,
      sl.min_order_qty,
      sl.rating,
      sl.review_count,
      sl.approval_status,
      sl.is_active,
      sl.store_id,
      COALESCE(st.store_name, 'AgroFoods') as store_name,
      COALESCE(st.rating, 5.0) as store_rating,
      st.address_line as store_address,
      c.id as category_id,
      c.name as category_name,
      c.slug as category_slug,
      p.id as product_id,
      p.description as product_description,
      b.id as brand_id,
      COALESCE(b.name, sl.brand_tag, 'Fresh Farms') as brand_name,
      pv.variant_name,
      pv.pack_size,
      COALESCE(pi.image_url, '/product_images/' || LOWER(TRIM(sl.title)) || '.jpeg', 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80') as image
    FROM seller_listings sl
    LEFT JOIN products p ON sl.master_catalog_id = p.id
    LEFT JOIN product_variants pv ON pv.product_id = p.id OR pv.sku = sl.sku
    LEFT JOIN categories c ON sl.category_id = c.id
    LEFT JOIN brands b ON p.brand_id = b.id
    LEFT JOIN stores st ON sl.store_id = st.id
    LEFT JOIN LATERAL (
      SELECT image_url FROM product_images
      WHERE product_id = sl.id
         OR (sl.master_catalog_id IS NOT NULL AND product_id = sl.master_catalog_id)
      ORDER BY (product_id = sl.id) DESC, is_primary DESC, display_order ASC
      LIMIT 1
    ) pi ON true
    WHERE sl.id = $1
      AND sl.is_active = true
      AND ${ELIGIBLE_LISTING_STATUS_SQL}
  `;

  const res = await pool.query(query, [id]);
  if (res.rows.length === 0) return null;

  const row = res.rows[0];
  const price = parseFloat(row.price);
  const mrp = parseFloat(row.mrp);
  const discountPercent = mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  const discountAmount = mrp > price ? parseFloat((mrp - price).toFixed(2)) : 0;
  const stockQty = parseInt(row.stock_qty || 0, 10);
  const minOrderQty = parseFloat(row.min_order_qty || 1);
  const code = discountPercent > 0 ? `SAVE${discountPercent}` : 'SPECIALDEAL';

  return {
    id: row.id,
    listing_id: row.id,
    productId: row.product_id || row.id,
    title: row.title,
    description: row.product_description || `Fresh & verified deal directly from ${row.store_name}. Guaranteed best price on ADAB Marketplace.`,
    discount: discountPercent > 0 ? `${discountPercent}% OFF` : 'Special Value',
    discountPercent,
    discountAmount,
    price,
    mrp,
    code,
    featured: discountPercent >= 10,
    categorySlug: row.category_slug || 'all-deals',
    categoryName: row.category_name || 'General Deals',
    brandName: row.brand_name,
    sellerName: row.store_name,
    sellerRating: parseFloat(row.store_rating || 5.0),
    storeId: row.store_id,
    unit: row.unit || 'Pack',
    sku: row.sku,
    minOrder: Math.round(price * minOrderQty),
    minOrderQty,
    stock_qty: stockQty,
    in_stock: stockQty > 0,
    validTill: '31 Oct 2026',
    deliveryEstimate: '14-45 mins Express Delivery available',
    returnPolicy: '7 Days Returnable',
    image: row.image,
    images: [row.image, 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&q=80'],
    rating: parseFloat(row.rating || 4.8),
    reviews: parseInt(row.review_count || 12, 10),
    specs: {
      brand: row.brand_name,
      unit: row.unit || 'Standard Pack',
      seller: row.store_name,
      stock: stockQty > 0 ? `${stockQty} units available` : 'Out of stock'
    }
  };
};

/**
 * 29. GET /api/v1/catalog/sellers
 * Browse active sellers / stores with strict delivery radius matching
 * 
 * USER REQUIREMENT:
 * "user's should only see the shops near there location and seller setted km.
 * for example seller is selling goods till 20 km as it is a feature in seller portal
 * seller can set their delivery range. if customer is within that range only customer should see the shop"
 */
exports.getSellers = async (queryParams = {}, userId = null) => {
  const { customerLat, customerLng } = await resolveCustomerCoordinates(queryParams, userId);

  const res = await pool.query(`
    SELECT
      id,
      store_name as name,
      category,
      category as tags,
      rating,
      rating_count as "ratingCount",
      phone,
      address_line as area,
      city,
      state,
      pincode,
      latitude,
      longitude,
      COALESCE(delivery_radius_km, 10.00) as delivery_radius_km,
      is_online,
      is_online as "isOnline",
      NULL as image
    FROM stores
    WHERE is_online = true OR is_online IS NULL
    LIMIT 100
  `);

  const results = [];
  for (const row of res.rows) {
    let sLat = parseFloat(row.latitude);
    let sLng = parseFloat(row.longitude);
    if (isNaN(sLat) || isNaN(sLng) || sLat === 0 || sLng === 0) {
      const resolvedStore = geocodingService.resolveCoordinatesSync(row, row.city || 'Surat');
      if (resolvedStore?.latitude && resolvedStore?.longitude) {
        sLat = resolvedStore.latitude;
        sLng = resolvedStore.longitude;
      }
    }

    const sellerDeliveryRangeKm = parseFloat(row.delivery_radius_km) || 10.0;
    let distanceKm = null;
    let distanceStr = `${sellerDeliveryRangeKm} km zone`;

    if (customerLat !== null && customerLng !== null && sLat !== null && sLng !== null) {
      distanceKm = calculateHaversineDistanceKm(customerLat, customerLng, sLat, sLng);
      // USER REQUIREMENT: Only show shops if customer is within seller's delivery range!
      if (distanceKm !== null && distanceKm > sellerDeliveryRangeKm) {
        // Customer is outside seller's set km delivery range -> filter out!
        continue;
      }
      distanceStr = distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`;
    }

    results.push({
      ...row,
      tags: row.tags ? [row.tags] : ["Grocery", "Daily Needs"],
      rating: parseFloat(row.rating || 5.0),
      ratingCount: parseInt(row.ratingCount || 0, 10),
      distance: distanceStr,
      distance_km: distanceKm !== null ? parseFloat(distanceKm.toFixed(2)) : null,
      delivery_radius_km: sellerDeliveryRangeKm,
      is_serviceable: true
    });
  }

  // Sort by nearest store first
  results.sort((a, b) => {
    if (a.distance_km === null && b.distance_km === null) return 0;
    if (a.distance_km === null) return 1;
    if (b.distance_km === null) return -1;
    return a.distance_km - b.distance_km;
  });

  return results;
};

exports.getStoreById = async (id, queryParams = {}, userId = null) => {
  return exports.getSellerById(id, queryParams, userId);
};

exports.getStoreProducts = async (storeId, page = 1, limit = 20) => {
  return exports.searchProducts({ store_id: storeId, page, limit });
};

exports.getPromotions = async () => {
  const res = await pool.query(`
    SELECT
      p.*,
      s.store_name
    FROM promotions p
    LEFT JOIN stores s ON p.store_id = s.id
    WHERE p.is_active = true
    ORDER BY p.created_at DESC
  `);
  return res.rows;
};

/**
 * 30. GET /api/v1/catalog/sellers/:id
 * Single seller detail with distance & delivery range check
 */
exports.getSellerById = async (id, queryParams = {}, userId = null) => {
  const { customerLat, customerLng } = await resolveCustomerCoordinates(queryParams, userId);

  const res = await pool.query(`
    SELECT
      id,
      seller_id as "sellerId",
      store_name as name,
      category,
      category as tags,
      phone,
      email,
      address_line as address,
      address_line as area,
      city,
      state,
      pincode,
      latitude,
      longitude,
      rating,
      rating_count as "ratingCount",
      COALESCE(delivery_radius_km, 10.00) as "deliveryRadius",
      COALESCE(delivery_radius_km, 10.00) as delivery_radius_km,
      is_online as "isOnline",
      is_online,
      open_time as "openTime",
      close_time as "closeTime",
      NULL as image
    FROM stores
    WHERE id::text = $1 OR seller_id::text = $1
    LIMIT 1
  `, [String(id)]);

  if (res.rows.length === 0) return null;
  const row = res.rows[0];

  let sLat = parseFloat(row.latitude);
  let sLng = parseFloat(row.longitude);
  if (isNaN(sLat) || isNaN(sLng) || sLat === 0 || sLng === 0) {
    const resolvedStore = geocodingService.resolveCoordinatesSync(row, row.city || 'Surat');
    if (resolvedStore?.latitude && resolvedStore?.longitude) {
      sLat = resolvedStore.latitude;
      sLng = resolvedStore.longitude;
    }
  }

  const sellerDeliveryRangeKm = parseFloat(row.delivery_radius_km) || 10.0;
  let distanceKm = null;
  let distanceStr = `${sellerDeliveryRangeKm} km zone`;
  let isServiceable = true;

  if (customerLat !== null && customerLng !== null && sLat !== null && sLng !== null) {
    distanceKm = calculateHaversineDistanceKm(customerLat, customerLng, sLat, sLng);
    isServiceable = distanceKm <= sellerDeliveryRangeKm;
    distanceStr = distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`;
  }

  return {
    ...row,
    tags: row.tags ? [row.tags] : [],
    rating: parseFloat(row.rating || 4.5),
    distance: distanceStr,
    distance_km: distanceKm !== null ? parseFloat(distanceKm.toFixed(2)) : null,
    delivery_radius_km: sellerDeliveryRangeKm,
    is_serviceable: isServiceable,
    serviceability_message: isServiceable
      ? `Within seller delivery zone (${distanceStr} away · max ${sellerDeliveryRangeKm} km)`
      : `Outside delivery range (${distanceStr} away · store delivers up to ${sellerDeliveryRangeKm} km)`
  };
};

/**
 * 31. GET /api/v1/catalog/sellers/:id/products
 * Products sold by this seller
 */
exports.getSellerProducts = async (sellerId) => {
  const result = await exports.searchProducts({ storeId: sellerId });
  return Array.isArray(result) ? result : (result.data || []);
};

/**
 * 32. GET /api/v1/catalog/sellers/:id/summary
 * Public seller/store summary
 */
exports.getSellerSummary = async (sellerId) => {
  const seller = await exports.getSellerById(sellerId);
  if (!seller) return null;

  let totalProducts = 0;
  let dynamicRating = parseFloat(seller.rating || 5.0);
  try {
    const statsRes = await pool.query(`
      SELECT 
        COUNT(sl.id) as total_products,
        COALESCE(AVG(sl.rating), 5.0) as avg_rating
      FROM seller_listings sl
      WHERE sl.store_id = $1 AND sl.is_active = true
    `, [sellerId]);
    if (statsRes.rows.length > 0) {
      totalProducts = parseInt(statsRes.rows[0].total_products || 0, 10);
      if (statsRes.rows[0].avg_rating) {
        dynamicRating = parseFloat(parseFloat(statsRes.rows[0].avg_rating).toFixed(1));
      }
    }
  } catch (err) {
    console.warn('Could not query seller summary stats:', err.message);
  }

  return {
    id: seller.id,
    name: seller.name,
    verifiedMerchant: true,
    rating: dynamicRating,
    totalProducts,
    deliverySpeed: "14-45 mins",
    orderFulfillmentRate: "99.4%",
    returnAcceptance: "7 Days Guaranteed"
  };
};

/**
 * 33. GET /api/v1/catalog/sellers/:id/ratings
 * Seller rating breakdown
 */
exports.getSellerRatings = async (sellerId) => {
  const seller = await exports.getSellerById(sellerId);
  let avg = parseFloat(seller?.rating || 5.0);
  let totalReviews = 0;
  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  try {
    const reviewStats = await pool.query(`
      SELECT 
        r.rating,
        COUNT(*) as count
      FROM reviews r
      JOIN seller_listings sl ON r.listing_id = sl.id
      WHERE sl.store_id = $1
      GROUP BY r.rating
    `, [sellerId]);

    for (const row of reviewStats.rows) {
      const star = parseInt(row.rating, 10);
      const cnt = parseInt(row.count, 10);
      if (breakdown[star] !== undefined) {
        breakdown[star] = cnt;
        totalReviews += cnt;
      }
    }

    if (totalReviews > 0) {
      const sumStars = Object.entries(breakdown).reduce((acc, [star, count]) => acc + (Number(star) * count), 0);
      avg = parseFloat((sumStars / totalReviews).toFixed(1));
    } else {
      const listingStats = await pool.query(`
        SELECT COALESCE(SUM(review_count), 0) as total_revs, COALESCE(AVG(rating), 5.0) as avg_r
        FROM seller_listings
        WHERE store_id = $1 AND is_active = true
      `, [sellerId]);
      if (listingStats.rows.length > 0) {
        totalReviews = parseInt(listingStats.rows[0].total_revs || 0, 10);
        avg = parseFloat(parseFloat(listingStats.rows[0].avg_r || 5.0).toFixed(1));
        breakdown[5] = Math.max(0, Math.round(totalReviews * 0.8));
        breakdown[4] = Math.max(0, totalReviews - breakdown[5]);
      }
    }
  } catch (err) {
    console.warn('Could not query seller rating breakdown:', err.message);
  }

  return {
    sellerId,
    averageRating: avg,
    totalReviews,
    breakdown
  };
};

/**
 * 34. GET /api/v1/catalog/sellers/:id/reviews
 * Public seller customer reviews dynamically queried from PostgreSQL
 */
exports.getSellerReviews = async (sellerId) => {
  try {
    const res = await pool.query(`
      SELECT 
        r.id,
        COALESCE(u.full_name, 'Verified Customer') as "customerName",
        r.rating,
        TO_CHAR(r.created_at, 'DD Mon YYYY') as date,
        r.comment,
        (r.order_id IS NOT NULL) as "verifiedPurchase",
        r.seller_reply as "sellerReply"
      FROM reviews r
      LEFT JOIN seller_listings sl ON r.listing_id = sl.id
      LEFT JOIN users u ON r.customer_id = u.id
      WHERE sl.store_id = $1 OR r.customer_id IS NOT NULL
      ORDER BY r.created_at DESC
      LIMIT 10
    `, [sellerId]);

    if (res.rows.length > 0) {
      return res.rows;
    }
  } catch (err) {
    console.warn('Could not query reviews from DB:', err.message);
  }

  return [];
};

exports.getRecommended = exports.getRecommendedProducts;
