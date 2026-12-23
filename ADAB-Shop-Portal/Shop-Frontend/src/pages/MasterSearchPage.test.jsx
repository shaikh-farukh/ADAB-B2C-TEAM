/**
 * @vitest-environment jsdom
 */
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MasterSearchPage from './MasterSearchPage';
import { sellerApi } from '../api/sellerApi';
import { LanguageProvider } from '../context/LanguageContext';

vi.mock('../api/sellerApi', () => ({
  sellerApi: {
    getNearbyCatalog: vi.fn()
  }
}));

const mockCatalog = [
  {
    id: 'lst-1',
    store_id: 'store-sup-1',
    name: 'Fortune Sunflower Oil 1L',
    category: 'Grocery',
    price: 135,
    mrp: 165,
    unit: 'bottle',
    min_order: 6,
    stock_qty: 120,
    store_name: 'Patel Wholesale Mart',
    store_city: 'Surat',
    store_rating: 4.9,
    distance_km: 2.5,
    credit_allowed: true,
    credit_days: '14',
    image_url: null
  },
  {
    id: 'lst-2',
    store_id: 'store-sup-2',
    name: 'Amul Gold Milk 1L',
    category: 'Dairy',
    price: 62,
    mrp: 68,
    unit: 'pack',
    min_order: 10,
    stock_qty: 40,
    store_name: 'Anand Dairy Depot',
    store_city: 'Surat',
    store_rating: 4.7,
    distance_km: 12.0,
    credit_allowed: false,
    credit_days: '0',
    image_url: null
  }
];

function renderPage(initialEntry = '/mastersearch') {
  return render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/mastersearch" element={<MasterSearchPage />} />
          <Route path="/buycart" element={<div>Purchase Cart Page</div>} />
          <Route path="/buy" element={<div>Buy Nearby Page</div>} />
          <Route path="/catalog" element={<div>FMCG Catalog Page</div>} />
        </Routes>
      </MemoryRouter>
    </LanguageProvider>
  );
}

describe('MasterSearchPage (Search & Buy)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sellerApi.getNearbyCatalog.mockResolvedValue({ success: true, data: mockCatalog });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders live supplier catalog without crashing and filters by category and distance', async () => {
    renderPage();

    expect(await screen.findByText('Fortune Sunflower Oil 1L')).toBeInTheDocument();
    expect(screen.getByText('Amul Gold Milk 1L')).toBeInTheDocument();

    // Filter by category Dairy
    fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: 'Dairy' } });
    expect(screen.queryByText('Fortune Sunflower Oil 1L')).not.toBeInTheDocument();
    expect(screen.getByText('Amul Gold Milk 1L')).toBeInTheDocument();

    // Reset category and filter within 5 km
    fireEvent.change(screen.getByLabelText('Filter by category'), { target: { value: 'all' } });
    fireEvent.change(screen.getByLabelText('Filter by distance'), { target: { value: '5' } });
    expect(screen.getByText('Fortune Sunflower Oil 1L')).toBeInTheDocument();
    expect(screen.queryByText('Amul Gold Milk 1L')).not.toBeInTheDocument();
  });

  it('queries backend with URL search parameter and adds items cleanly to adab_buy_cart', async () => {
    renderPage('/mastersearch?q=Oil');

    await waitFor(() => {
      expect(sellerApi.getNearbyCatalog).toHaveBeenCalledWith({ q: 'Oil' });
    });

    expect(await screen.findByText('Fortune Sunflower Oil 1L')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add to Cart/i }));

    const savedCart = JSON.parse(localStorage.getItem('adab_buy_cart') || '[]');
    expect(savedCart).toHaveLength(1);
    expect(savedCart[0]).toMatchObject({
      id: 'lst-1',
      store_id: 'store-sup-1',
      store_name: 'Patel Wholesale Mart',
      price: 135,
      quantity: 6,
      min_order: 6,
      unit: 'bottle'
    });
  });

  it('supports Buy Now navigation to /buycart and shows Retry on API error', async () => {
    sellerApi.getNearbyCatalog.mockRejectedValueOnce(new Error('Service unavailable'));
    renderPage();

    expect(await screen.findByText(/Service unavailable/i)).toBeInTheDocument();

    sellerApi.getNearbyCatalog.mockResolvedValueOnce({ success: true, data: mockCatalog });
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    expect(await screen.findByText('Fortune Sunflower Oil 1L')).toBeInTheDocument();
    const buyNowButtons = screen.getAllByRole('button', { name: /Buy Now/i });
    fireEvent.click(buyNowButtons[0]);

    expect(await screen.findByText('Purchase Cart Page')).toBeInTheDocument();
  });
});
