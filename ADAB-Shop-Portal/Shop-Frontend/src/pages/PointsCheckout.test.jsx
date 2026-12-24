import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import BuyCartPage from './BuyCartPage';
import CatalogCheckoutPage from './CatalogCheckoutPage';
import PointsPage from './PointsPage';
import { sellerApi } from '../api/sellerApi';
import sellerService from '../services/sellerService';
import { clampRedeemPoints, getRedemptionLimits } from '../utils/rewardPoints';

vi.mock('../api/sellerApi', () => ({
  sellerApi: {
    getBuyerCreditBalance: vi.fn(),
    getPoints: vi.fn(),
    createPurchaseOrder: vi.fn(),
    bulkOrderRestockCases: vi.fn(),
  },
}));

vi.mock('../services/sellerService', () => ({
  default: {
    getProfile: vi.fn(),
  },
}));

vi.mock('../utils/razorpayCheckout', () => ({
  initiateRazorpayPayment: vi.fn(),
}));

describe('Reward Points Utilities & Checkout Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    window.scrollTo = vi.fn();

    sellerApi.getBuyerCreditBalance.mockResolvedValue({
      data: { available_amount: 50000, total_limit: 50000, utilized_amount: 0 },
    });
    sellerService.getProfile.mockResolvedValue({
      data: { store: { store_name: 'Test Kirana', address_line: 'APMC Market', city: 'Surat', pincode: '395007', phone: '9876543210' } },
    });
    sellerApi.getPoints.mockResolvedValue({
      data: {
        balance: 600,
        total_earned: 800,
        total_redeemed: 200,
        expiring_soon: 45,
        tier: 'SILVER',
        history: [
          { id: 'h-1', points_change: 50, transaction_type: 'EARN_POS', reference_id: 'POS-1001', balance_after: 600, created_at: '2026-12-20T10:00:00Z' },
          { id: 'h-2', points_change: -200, transaction_type: 'REDEEM_ORDER', reference_id: 'PO-B2B-99', balance_after: 550, created_at: '2026-12-18T10:00:00Z' },
        ],
      },
    });
    sellerApi.createPurchaseOrder.mockResolvedValue({
      data: [{ id: 'po-1', po_number: 'PO-B2B-101', total_amount: 450, points_redeemed: 449, points_earned: 0 }],
    });
    sellerApi.bulkOrderRestockCases.mockResolvedValue({
      success: true,
      data: {
        orders: [{ order_number: 'B2B-ORD-1', po_number: 'PO-B2B-ORD-1', assigned_distributor: 'Surat Dist', total_amount: 500 }],
        total_amount: 500,
        points_redeemed: 500,
        points_earned: 0,
      },
    });
  });

  it('enforces 50% order cap and balance limits in rewardPoints utility', () => {
    expect(getRedemptionLimits({ balance: 800, orderTotal: 500, isCredit: true })).toEqual({
      availableBalance: 800,
      maxByOrder: 250,
      maxRedeemable: 250,
      estimatedEarn: 5,
    });

    expect(getRedemptionLimits({ balance: 150, orderTotal: 1000, isCredit: false })).toEqual({
      availableBalance: 150,
      maxByOrder: 500,
      maxRedeemable: 150,
      estimatedEarn: 5,
    });

    expect(clampRedeemPoints(999, 250)).toBe(250);
    expect(clampRedeemPoints(-10, 250)).toBe(0);
  });

  it('renders PointsPage with tier, expiring count, and recent ledger transactions', async () => {
    render(
      <LanguageProvider>
        <MemoryRouter>
          <PointsPage />
        </MemoryRouter>
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('SILVER Tier')).toBeInTheDocument();
    });
    expect(screen.getByText('45')).toBeInTheDocument();
    expect(screen.getByText('POS Walk-in Sale Reward')).toBeInTheDocument();
    expect(screen.getByText('+50 pts')).toBeInTheDocument();
    expect(screen.getByText('-200 pts')).toBeInTheDocument();
  });

  it('applies auto-suggested max-50% points discount in BuyCartPage and sends points_to_redeem', async () => {
    localStorage.setItem(
      'adab_buy_cart',
      JSON.stringify([
        { id: 'lst-1', store_id: 'supp-1', store_name: 'Supplier Mart', name: 'Basmati Rice 5kg', price: 400, quantity: 2, min_order: 1 },
      ])
    );

    render(
      <LanguageProvider>
        <MemoryRouter>
          <BuyCartPage />
        </MemoryRouter>
      </LanguageProvider>
    );

    // Subtotal ₹800 + default Porter ₹99 = ₹899 -> max 50% redeemable = 449 pts
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Suggested: Apply 449 pts/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Suggested: Apply 449 pts/i }));
    expect(screen.getByText(/Reward Points Discount \(449 pts\)/i)).toBeInTheDocument();
    expect(screen.getByText('₹450')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Place Purchase Order/i }));

    await waitFor(() => {
      expect(sellerApi.createPurchaseOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          points_to_redeem: 449,
        })
      );
    });
  });

  it('applies max-50% points discount in CatalogCheckoutPage and passes points_to_redeem to bulkOrderRestockCases', async () => {
    localStorage.setItem(
      'adab_seller_restock_cart',
      JSON.stringify([
        {
          id: 'master-1',
          product_name: 'Tata Salt 1kg',
          brand_name: 'Tata',
          case_size: 10,
          case_wholesale_price: 1000,
          case_mrp: 1200,
          profit_per_case: 200,
          orderedCases: 1,
        },
      ])
    );

    render(
      <LanguageProvider>
        <MemoryRouter>
          <CatalogCheckoutPage />
        </MemoryRouter>
      </LanguageProvider>
    );

    // Order total ₹1000 -> 50% cap = 500 pts
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Suggested: Apply 500 pts/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Suggested: Apply 500 pts/i }));
    fireEvent.click(screen.getByRole('button', { name: /Place Restock Order \(₹500\.00\)/i }));

    await waitFor(() => {
      expect(sellerApi.bulkOrderRestockCases).toHaveBeenCalledWith(
        expect.objectContaining({
          points_to_redeem: 500,
        })
      );
    });
  });
});
