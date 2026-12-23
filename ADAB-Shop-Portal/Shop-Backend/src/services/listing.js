const ListingRepository = require('../repositories/listing');
const { createListingSchema, updateListingSchema } = require('../dtos/listingDto');

class ListingService {
  async createListing(storeId, data) {
    const validatedData = createListingSchema.parse(data);
    // Sellers can only create listings as DRAFT or SUBMITTED — never self-approve
    validatedData.approval_status = validatedData.approval_status === 'SUBMITTED' ? 'SUBMITTED' : 'DRAFT';
    validatedData.is_active = false;
    return await ListingRepository.createListing(storeId, validatedData);
  }

  async getCategories() {
    return await ListingRepository.getCategories();
  }

  async getListings(storeId, filters) {
    return await ListingRepository.getListings(storeId, filters);
  }

  async getListingById(storeId, id) {
    const listing = await ListingRepository.getListingById(storeId, id);
    if (!listing) throw new Error('Listing not found');
    return listing;
  }

  async updateListing(storeId, id, data) {
    const existing = await this.getListingById(storeId, id);
    if (!['DRAFT', 'CHANGES_REQUIRED', 'APPROVED', 'REJECTED', 'PUBLISHED'].includes(existing.approval_status)) {
      throw new Error(`Cannot edit listing while it is in ${existing.approval_status} state. It must be in DRAFT, CHANGES_REQUIRED, APPROVED, REJECTED, or PUBLISHED.`);
    }
    const validatedData = updateListingSchema.parse(data);

    // Identify if this is strictly an operational update (active/deactive toggle, stock update, allowed buyers)
    const operationalKeys = ['is_active', 'stock_qty', 'allowed_buyers'];
    const passedKeys = Object.keys(data).filter(k => data[k] !== undefined);
    const isOperationalOnly = passedKeys.length > 0 && passedKeys.every(k => operationalKeys.includes(k) || k === 'approval_status');

    let shouldReSubmit = false;

    if (existing.approval_status === 'PUBLISHED' || existing.approval_status === 'APPROVED') {
      if (isOperationalOnly) {
        // Operational changes (active toggle, stock, allowed buyers) remain APPROVED
        validatedData.approval_status = 'APPROVED';
      } else {
        // Core specification change requires admin re-review
        validatedData.approval_status = 'SUBMITTED';
        shouldReSubmit = true;
      }
    } else if (existing.approval_status === 'REJECTED') {
      // If seller edits a rejected listing, allow moving it back to DRAFT or SUBMITTED
      if (data.approval_status === 'SUBMITTED') {
        validatedData.approval_status = 'SUBMITTED';
        validatedData.rejection_reason = null;
      } else {
        validatedData.approval_status = 'DRAFT';
        validatedData.rejection_reason = null;
      }
      validatedData.is_active = false;
    } else {
      // DRAFT / CHANGES_REQUIRED: never allow self-approval via PATCH
      validatedData.approval_status = data.approval_status === 'SUBMITTED' ? 'SUBMITTED' : existing.approval_status;
      validatedData.is_active = false;
    }

    const listing = await ListingRepository.updateListing(storeId, id, validatedData);
    if (!listing) throw new Error('Listing not found');

    if (shouldReSubmit) {
      const pool = require('../../db');
      await pool.query(
        `INSERT INTO product_approval_history (listing_id, previous_status, new_status, rejection_reason, action_at) VALUES ($1, $2, $3, $4, NOW())`,
        [id, existing.approval_status, 'SUBMITTED', 'Seller edited listing details and re-submitted for review']
      );
      try {
        const notificationProducer = require('./notificationProducer');
        await notificationProducer.listingSubmitted(storeId, listing.title);
      } catch (notifErr) {
        console.warn('[ListingService] Failed to dispatch notification (non-fatal):', notifErr.message);
      }
    }

    return listing;
  }

  async deleteListing(storeId, id) {
    const listing = await ListingRepository.deleteListing(storeId, id);
    if (!listing) throw new Error('Listing not found');
    return listing;
  }

  async batchDeleteListings(storeId, ids) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new Error('No listing IDs provided for deletion');
    }
    return await ListingRepository.batchDeleteListings(storeId, ids);
  }

  async submitListing(storeId, id) {
    const listing = await this.getListingById(storeId, id);
    if (!['DRAFT', 'CHANGES_REQUIRED', 'APPROVED', 'REJECTED'].includes(listing.approval_status)) {
      throw new Error(`Cannot submit listing from state: ${listing.approval_status}`);
    }
    
    // Write history
    const pool = require('../../db');
    const reasonText = listing.approval_status === 'APPROVED' 
      ? 'Seller edited approved listing and re-submitted for review' 
      : listing.approval_status === 'REJECTED'
      ? 'Seller corrected rejected listing and re-submitted for review'
      : 'Seller submitted for review';

    await pool.query(
      `INSERT INTO product_approval_history (listing_id, previous_status, new_status, rejection_reason, action_at) VALUES ($1, $2, $3, $4, NOW())`,
      [id, listing.approval_status, 'SUBMITTED', reasonText]
    );

    const updated = await ListingRepository.updateListing(storeId, id, { 
      approval_status: 'SUBMITTED',
      rejection_reason: null
    });

    try {
      const notificationProducer = require('./notificationProducer');
      await notificationProducer.listingSubmitted(storeId, listing.title);
    } catch (notifErr) {
      console.warn('[ListingService] Failed to dispatch notification (non-fatal):', notifErr.message);
    }

    return updated;
  }

  async publishListing(storeId, id) {
    const listing = await this.getListingById(storeId, id);
    if (!['APPROVED', 'PUBLISHED'].includes(listing.approval_status)) {
      const err = new Error('Forbidden: Listing must be approved by Admin before publishing.');
      err.statusCode = 403;
      throw err;
    }

    return await ListingRepository.updateListing(storeId, id, {
      approval_status: 'APPROVED',
      is_active: true
    });
  }

  async getApprovalHistory(storeId, id) {
    // Basic authorization check - is this listing owned by this store?
    await this.getListingById(storeId, id);
    return await ListingRepository.getApprovalHistory(id);
  }

  async addDocument(storeId, id, data) {
    await this.getListingById(storeId, id);
    if (!data.document_type || !data.file_url) throw new Error('Missing required document fields');
    return await ListingRepository.addDocument(id, data);
  }

  async deleteImage(storeId, id, imageId) {
    await this.getListingById(storeId, id);
    return await ListingRepository.deleteImage(imageId);
  }

  async getListingIssues(storeId, id) {
    return await ListingRepository.getListingIssues(storeId, id);
  }
}

module.exports = new ListingService();
