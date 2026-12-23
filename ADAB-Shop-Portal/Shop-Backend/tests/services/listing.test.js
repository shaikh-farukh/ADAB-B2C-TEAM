jest.mock('../../src/repositories/listing', () => ({
  createListing: jest.fn(async (storeId, data) => ({ id: 'lst-1', store_id: storeId, ...data })),
  getListingById: jest.fn(),
  updateListing: jest.fn(async (storeId, id, data) => ({ id, store_id: storeId, ...data }))
}));

const ListingRepository = require('../../src/repositories/listing');
const ListingService = require('../../src/services/listing');

describe('ListingService Approval Guard Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('forces DRAFT and is_active=false if seller attempts createListing with approval_status=APPROVED', async () => {
    const res = await ListingService.createListing('store-1', {
      title: 'Organic Turmeric',
      mrp: 100,
      sell_price: 80,
      approval_status: 'APPROVED',
      is_active: true
    });

    expect(ListingRepository.createListing).toHaveBeenCalledWith(
      'store-1',
      expect.objectContaining({
        approval_status: 'DRAFT',
        is_active: false
      })
    );
    expect(res.approval_status).toBe('DRAFT');
  });

  it('allows createListing with SUBMITTED while keeping is_active=false', async () => {
    const res = await ListingService.createListing('store-1', {
      title: 'Organic Turmeric',
      mrp: 100,
      sell_price: 80,
      approval_status: 'SUBMITTED',
      is_active: true
    });

    expect(res.approval_status).toBe('SUBMITTED');
    expect(res.is_active).toBe(false);
  });

  it('blocks self-approval via updateListing on DRAFT items', async () => {
    ListingRepository.getListingById.mockResolvedValue({
      id: 'lst-1',
      store_id: 'store-1',
      title: 'Salt',
      approval_status: 'DRAFT'
    });

    const res = await ListingService.updateListing('store-1', 'lst-1', {
      title: 'Salt Refined',
      approval_status: 'APPROVED',
      is_active: true
    });

    expect(res.approval_status).toBe('DRAFT');
    expect(res.is_active).toBe(false);
  });

  it('rejects publishListing with 403 unless listing is already APPROVED', async () => {
    ListingRepository.getListingById.mockResolvedValue({
      id: 'lst-1',
      store_id: 'store-1',
      title: 'Salt',
      approval_status: 'SUBMITTED'
    });

    await expect(ListingService.publishListing('store-1', 'lst-1')).rejects.toMatchObject({
      statusCode: 403,
      message: expect.stringContaining('approved by Admin')
    });
    expect(ListingRepository.updateListing).not.toHaveBeenCalled();
  });

  it('allows publishListing when listing is already APPROVED', async () => {
    ListingRepository.getListingById.mockResolvedValue({
      id: 'lst-1',
      store_id: 'store-1',
      title: 'Salt',
      approval_status: 'APPROVED'
    });

    const res = await ListingService.publishListing('store-1', 'lst-1');
    expect(res).toEqual({
      id: 'lst-1',
      store_id: 'store-1',
      approval_status: 'APPROVED',
      is_active: true
    });
  });
});
