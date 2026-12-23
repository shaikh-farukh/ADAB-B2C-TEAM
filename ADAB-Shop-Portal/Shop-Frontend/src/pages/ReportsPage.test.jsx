import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ReportsPage from './ReportsPage';
import { LanguageProvider } from '../context/LanguageContext';
import { sellerApi } from '../api/sellerApi';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  AreaChart: ({ children }) => <div>{children}</div>,
  Area: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />,
  BarChart: ({ children }) => <div>{children}</div>,
  Bar: () => <div />,
}));

vi.mock('../api/sellerApi', () => ({
  sellerApi: {
    getAnalytics: vi.fn(),
    getGstrReport: vi.fn(),
  },
}));

describe('ReportsPage GSTR Item-Level Tax CSV Export', () => {
  let lastBlobParts = null;

  beforeEach(() => {
    vi.clearAllMocks();
    lastBlobParts = null;

    globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-gstr-csv');
    globalThis.URL.revokeObjectURL = vi.fn();
    const OriginalBlob = globalThis.Blob;
    globalThis.Blob = function MockBlob(parts, options) {
      lastBlobParts = parts;
      return new OriginalBlob(parts, options);
    };
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    sellerApi.getAnalytics.mockResolvedValue({
      data: {
        summary: { total_orders: 2, total_revenue: 778 },
        chartData: [{ name: 'Dec 20', orders: 2, revenue: 778 }],
      },
    });

    sellerApi.getGstrReport.mockResolvedValue({
      data: {
        period: 'LAST_30_DAYS',
        items: [
          {
            invoice_number: 'INV-101',
            order_date: '2026-12-20T10:00:00Z',
            channel: 'CUSTOMER_APP',
            item_name: '=SUM(A1:A2) Promo',
            hsn_code: '4001',
            category_name: 'Beverages',
            quantity: 1,
            unit_price: 118,
            taxable_value: 100,
            gst_rate: 18,
            cgst_rate: 9,
            cgst_amount: 9,
            sgst_rate: 9,
            sgst_amount: 9,
            total_tax: 18,
            gross_amount: 118,
          },
          {
            invoice_number: 'PO-B2B-900',
            order_date: '2026-12-19T08:00:00Z',
            channel: 'B2B_OUTBOUND',
            item_name: 'Fresh Tomatoes',
            hsn_code: '0709',
            category_name: 'Fruits & Vegetables',
            quantity: 2,
            unit_price: 50,
            taxable_value: 100,
            gst_rate: 0,
            cgst_rate: 0,
            cgst_amount: 0,
            sgst_rate: 0,
            sgst_amount: 0,
            total_tax: 0,
            gross_amount: 100,
          },
        ],
        slabs: [
          { rate: 0, item_count: 1, taxable_value: 100, cgst_amount: 0, sgst_amount: 0, total_tax: 0, gross_amount: 100 },
          { rate: 18, item_count: 1, taxable_value: 100, cgst_amount: 9, sgst_amount: 9, total_tax: 18, gross_amount: 118 },
        ],
        summary: {
          period: 'LAST_30_DAYS',
          total_items: 2,
          total_invoices: 2,
          taxable_value: 200,
          cgst_amount: 9,
          sgst_amount: 9,
          total_tax: 18,
          gross_amount: 218,
        },
      },
    });
  });

  it('fetches item-level GSTR report and generates multi-slab CSV with formula neutralization', async () => {
    render(
      <LanguageProvider>
        <MemoryRouter>
          <ReportsPage />
        </MemoryRouter>
      </LanguageProvider>
    );

    const gstrBtn = await screen.findByRole('button', { name: /GSTR Summary/i });
    fireEvent.click(gstrBtn);

    await waitFor(() => {
      expect(sellerApi.getGstrReport).toHaveBeenCalledWith({ period: 'LAST_30_DAYS' });
      expect(lastBlobParts).not.toBeNull();
    });

    const csvText = String(lastBlobParts[0]);
    expect(csvText).toContain('"Invoice / Order No","Order Date","Channel","Item Name","HSN/SAC Code"');
    expect(csvText).toContain('"\'=SUM(A1:A2) Promo","4001","Beverages",1,118.00,100.00,18,9,9.00,9,9.00,18.00,118.00');
    expect(csvText).toContain('"PO-B2B-900","2026-12-19","B2B_OUTBOUND","Fresh Tomatoes","0709"');
    expect(csvText).toContain('"GST Slab Summary (%)"');
    expect(csvText).toContain('"18%","1","100.00","9.00","9.00","18.00","118.00"');
    expect(csvText).toContain('"TOTAL","2","200.00","9.00","9.00","18.00","218.00"');
  });
});
