import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FreightPage from './FreightPage';
import { LanguageProvider } from '../context/LanguageContext';
import { sellerApi } from '../api/sellerApi';

vi.mock('../api/sellerApi', () => ({
  sellerApi: {
    getB2BOrders: vi.fn(),
    updateB2BOrderStatus: vi.fn(),
  },
}));

const SAMPLE_SHIPMENTS = [
  {
    id: 'ord-pack-1',
    po_number: 'PO-PACK-101',
    status: 'PACKING',
    order_direction: 'SOLD',
    partner_name: 'Patel Provision Store',
    partner_city: 'Vadodara',
    distance: 112.4,
    distance_tier: 'far',
    freight_partner: 'Delhivery Freight',
    total_amount: 14500,
    items: [{ id: 'i1', item_name: 'Aashirvaad Atta 10kg', quantity: 10 }],
  },
  {
    id: 'ord-transit-2',
    po_number: 'PO-TRN-202',
    status: 'IN_TRANSIT',
    order_direction: 'BOUGHT',
    partner_name: 'Apex City Stockists',
    partner_city: 'Surat',
    distance: 12.5,
    distance_tier: 'near',
    freight_partner: 'Porter Truck',
    tracking_number: 'PRT-991122',
    driver_name: 'Rameshbhai Patel',
    driver_phone: '9876501234',
    vehicle_number: 'GJ05AB1234',
    total_amount: 8400,
    source_channel: 'NEARBY_KIRANA',
    items: [{ id: 'i2', item_name: 'Amul Butter 500g', quantity: 20 }],
  },
  {
    id: 'ord-deliv-3',
    po_number: 'PO-DLV-303',
    status: 'DELIVERED',
    order_direction: 'BOUGHT',
    partner_name: 'Global Masala Co',
    partner_city: 'Mumbai',
    distance: 285,
    distance_tier: 'far',
    freight_partner: 'Delhivery Freight',
    payment_reference: 'DLV-445566',
    total_amount: 19200,
    items: [],
  },
  {
    id: 'ord-cancel-4',
    po_number: 'PO-CAN-404',
    status: 'CANCELLED',
    order_direction: 'SOLD',
    partner_name: 'Shree Kirana',
    partner_city: 'Rajkot',
    distance: 220,
    distance_tier: 'far',
    freight_partner: 'Delhivery Freight',
    rejection_reason: 'Stock out at warehouse',
    total_amount: 5000,
    items: [],
  },
];

const renderFreightPage = () => {
  return render(
    <LanguageProvider>
      <MemoryRouter>
        <FreightPage />
      </MemoryRouter>
    </LanguageProvider>
  );
};

describe('FreightPage Component (Interactive Logistics Hub)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sellerApi.getB2BOrders.mockResolvedValue({ data: SAMPLE_SHIPMENTS });
    sellerApi.updateB2BOrderStatus.mockResolvedValue({ success: true });
  });

  it('defaults to All Shipments tab, renders KPI counts, carrier details, and status-accurate milestones', async () => {
    renderFreightPage();

    await waitFor(() => {
      expect(screen.getByText('PO-PACK-101')).toBeInTheDocument();
    });

    expect(screen.getByText('PO-TRN-202')).toBeInTheDocument();
    expect(screen.getByText('PO-DLV-303')).toBeInTheDocument();
    expect(screen.getByText('PO-CAN-404')).toBeInTheDocument();

    // Verify carrier, tracking & driver metadata on transit card
    expect(screen.getByText('PRT-991122')).toBeInTheDocument();
    expect(screen.getByText('Rameshbhai Patel')).toBeInTheDocument();
    expect(screen.getByText('GJ05AB1234')).toBeInTheDocument();

    // Cancelled order shows cancellation notice instead of milestone stepper
    expect(screen.getByText(/Shipment halted \(Cancelled\) — Stock out at warehouse/i)).toBeInTheDocument();

    // PACKING card keeps Picked Up as gray/pending (not emerald completed)
    const packingCard = screen.getByText('PO-PACK-101').closest('.card');
    expect(within(packingCard).getByText(/Packed & Confirmed/i)).toBeInTheDocument();
    const pickedUpBadge = within(packingCard).getByText(/Picked Up/i);
    expect(pickedUpBadge.className).toContain('bg-gray-100');
  });

  it('filters shipments by status KPI tab, direction, distance tier, and search query', async () => {
    renderFreightPage();

    await waitFor(() => {
      expect(screen.getByText('PO-PACK-101')).toBeInTheDocument();
    });

    // Click "In Transit" KPI tab
    const inTransitTab = screen.getByRole('button', { name: /In Transit\s*1/i });
    fireEvent.click(inTransitTab);
    expect(screen.getByText('PO-TRN-202')).toBeInTheDocument();
    expect(screen.queryByText('PO-PACK-101')).not.toBeInTheDocument();

    // Back to All Shipments and search by waybill
    fireEvent.click(screen.getByRole('button', { name: /All Shipments/i }));
    fireEvent.change(screen.getByPlaceholderText(/Search by PO #/i), { target: { value: 'DLV-445566' } });
    expect(screen.getByText('PO-DLV-303')).toBeInTheDocument();
    expect(screen.queryByText('PO-TRN-202')).not.toBeInTheDocument();

    // Clear search and filter by Outbound Dispatch
    fireEvent.change(screen.getByPlaceholderText(/Search by PO #/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Filter by direction/i), { target: { value: 'SOLD' } });
    expect(screen.getByText('PO-PACK-101')).toBeInTheDocument();
    expect(screen.getByText('PO-CAN-404')).toBeInTheDocument();
    expect(screen.queryByText('PO-TRN-202')).not.toBeInTheDocument();
  });

  it('allows dispatching an outbound PACKING shipment with carrier & waybill', async () => {
    renderFreightPage();

    await waitFor(() => {
      expect(screen.getByText('PO-PACK-101')).toBeInTheDocument();
    });

    const packingCard = screen.getByText('PO-PACK-101').closest('.card');
    fireEvent.click(within(packingCard).getByRole('button', { name: /Dispatch Shipment/i }));

    fireEvent.change(within(packingCard).getByLabelText(/Carrier \/ Transporter/i), { target: { value: 'BlueDart Surface' } });
    fireEvent.change(within(packingCard).getByLabelText(/Waybill \/ Tracking No\./i), { target: { value: 'BD-889900' } });
    fireEvent.click(within(packingCard).getByRole('button', { name: /Confirm Dispatch/i }));

    await waitFor(() => {
      expect(sellerApi.updateB2BOrderStatus).toHaveBeenCalledWith('ord-pack-1', 'IN_TRANSIT', {
        delivery_method: 'BlueDart Surface',
        payment_reference: 'BD-889900',
      });
    });

    expect(within(packingCard).getByText('BD-889900')).toBeInTheDocument();
  });

  it('allows confirming physical delivery on an inbound IN_TRANSIT shipment', async () => {
    renderFreightPage();

    await waitFor(() => {
      expect(screen.getByText('PO-TRN-202')).toBeInTheDocument();
    });

    const transitCard = screen.getByText('PO-TRN-202').closest('.card');
    fireEvent.click(within(transitCard).getByRole('button', { name: /Confirm Delivery Received/i }));

    await waitFor(() => {
      expect(sellerApi.updateB2BOrderStatus).toHaveBeenCalledWith('ord-transit-2', 'DELIVERED', {
        auto_add_stock: true,
      });
    });

    expect(within(transitCard).getByText('Delivered')).toBeInTheDocument();
  });
});
