/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RecommendationsPage from './RecommendationsPage';
import { sellerApi } from '../api/sellerApi';
import listingService from '../services/listingService';
import { LanguageProvider } from '../context/LanguageContext';

vi.mock('../api/sellerApi', () => ({
  sellerApi: {
    getRecommendations: vi.fn(),
    adoptMasterCatalogItem: vi.fn()
  }
}));

vi.mock('../services/listingService', () => ({
  default: {
    updateListing: vi.fn()
  }
}));

const mockRecommendations = {
  productsToSell: [
    {
      id: 'mci-1',
      name: 'Tata Tea Gold 500g',
      brand: 'Tata',
      category: 'Beverages',
      mrp: 300,
      price: 230,
      case_size: 20,
      profit_margin: 23.3,
      badge: 'High Margin · 23.3%',
      source: 'master_catalog'
    }
  ],
  restockAlerts: [
    {
      id: 'lst-low-1',
      name: 'Amul Taaza Milk 1L',
      brand: 'Amul',
      category: 'Dairy',
      unit: 'pack',
      stock_qty: 2,
      mrp: 72,
      sell_price: 70,
      price: 60,
      recommended_qty: 23,
      urgency: 'HIGH',
      badge: 'Critical · 2 left',
      manufacturer_product_id: null
    }
  ]
};

function renderPage() {
  return render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/recommendations']}>
        <Routes>
          <Route path="/recommendations" element={<RecommendationsPage />} />
          <Route path="/mastersearch" element={<div>Master Search Page</div>} />
          <Route path="/catalog" element={<div>Catalog Page</div>} />
        </Routes>
      </MemoryRouter>
    </LanguageProvider>
  );
}

describe('RecommendationsPage (Smart AI Restock)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sellerApi.getRecommendations.mockResolvedValue({ success: true, data: mockRecommendations });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Products to Sell tab and supports 1-click Add to My Store', async () => {
    sellerApi.adoptMasterCatalogItem.mockResolvedValue({ success: true, data: { adopted: true } });
    renderPage();

    expect(await screen.findByText('Tata Tea Gold 500g')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add to My Store/i }));

    await waitFor(() => {
      expect(sellerApi.adoptMasterCatalogItem).toHaveBeenCalledWith({
        masterCatalogId: 'mci-1',
        sellPrice: 300,
        stockQty: 20
      });
    });

    expect(await screen.findByText(/Added to Store/i)).toBeInTheDocument();
  });

  it('switches to Restock Alerts tab and supports +20 Quick Stock update', async () => {
    listingService.updateListing.mockResolvedValue({ success: true });
    renderPage();

    expect(await screen.findByText('Tata Tea Gold 500g')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Restock Alerts \(1\)/i }));
    expect(await screen.findByText('Amul Taaza Milk 1L')).toBeInTheDocument();
    expect(screen.getByText('Critical · 2 left')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /\+20 Quick Stock/i }));

    await waitFor(() => {
      expect(listingService.updateListing).toHaveBeenCalledWith('lst-low-1', { stock_qty: 22 });
    });
  });
});
