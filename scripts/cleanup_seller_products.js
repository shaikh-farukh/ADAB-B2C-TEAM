const pool = require('../ADAB-Shop-Portal/Shop-Backend/db');
const cloudinaryService = require('../ADAB-Shop-Portal/Shop-Backend/src/services/cloudinaryService');

async function removeAllSellerProducts() {
  const client = await pool.connect();
  try {
    console.log('--- Step 1: Identifying Cloudinary Images to Clean Up ---');
    const imgQuery = await client.query(`
      SELECT id, image_url, image_public_id 
      FROM product_images
    `);

    for (const img of imgQuery.rows) {
      let publicId = img.image_public_id;
      if (!publicId && img.image_url && img.image_url.includes('res.cloudinary.com')) {
        const match = img.image_url.match(/\/upload\/(?:v\d+\/)?([^\.]+)/);
        if (match && match[1]) {
          publicId = match[1];
        }
      }

      if (publicId) {
        console.log(`Destroying Cloudinary asset: ${publicId}`);
        try {
          const res = await cloudinaryService.destroyImage(publicId);
          console.log(`Cloudinary destroy result for ${publicId}:`, res);
        } catch (cloudErr) {
          console.warn(`Failed to destroy Cloudinary image ${publicId}:`, cloudErr.message);
        }
      }
    }

    console.log('\n--- Step 2: Deleting Database Records in Transaction ---');
    await client.query('BEGIN');

    // 1. Delete inventory transactions for affected inventory
    const delInvTx = await client.query(`
      DELETE FROM inventory_transactions 
      WHERE inventory_id IN (
        SELECT id FROM inventory WHERE listing_id IN (SELECT id FROM seller_listings)
      ) RETURNING id
    `);
    console.log(`Deleted ${delInvTx.rowCount} inventory_transactions.`);

    // 2. Delete inventory reservations for affected inventory
    const delInvRes = await client.query(`
      DELETE FROM inventory_reservations 
      WHERE inventory_id IN (
        SELECT id FROM inventory WHERE listing_id IN (SELECT id FROM seller_listings)
      ) RETURNING id
    `);
    console.log(`Deleted ${delInvRes.rowCount} inventory_reservations.`);

    // 3. Delete reviews linked to seller_listings
    const delReviews = await client.query('DELETE FROM reviews WHERE listing_id IS NOT NULL RETURNING id');
    console.log(`Deleted ${delReviews.rowCount} reviews referencing seller listings.`);

    // 4. Delete all seller listings (cascades to product_images, variants, inventory, etc.)
    const delListings = await client.query('DELETE FROM seller_listings RETURNING id, title');
    console.log(`Deleted ${delListings.rowCount} seller listings:`);
    delListings.rows.forEach(r => console.log(`  - [${r.id}] ${r.title}`));

    await client.query('COMMIT');
    console.log('\n--- Step 3: Verifying Database Counts ---');

    const checkListings = await client.query('SELECT count(*) FROM seller_listings');
    const checkImages = await client.query('SELECT count(*) FROM product_images');
    const checkVariants = await client.query('SELECT count(*) FROM listing_variants');
    const checkInventory = await client.query('SELECT count(*) FROM inventory');

    console.log('Remaining seller_listings:', checkListings.rows[0].count);
    console.log('Remaining product_images:', checkImages.rows[0].count);
    console.log('Remaining listing_variants:', checkVariants.rows[0].count);
    console.log('Remaining inventory:', checkInventory.rows[0].count);

    console.log('\n✅ All seller products have been successfully removed!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error removing seller products:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

removeAllSellerProducts().catch(err => {
  console.error(err);
  process.exit(1);
});
