import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OrderStatusView from '../components/OrderStatusView.jsx';
import OrdersView from '../components/OrdersView.jsx';
import { OrderAPI } from '../services/api.js';

describe('Phase 4 Frontend: Enterprise Order Lifecycle & Tracking Expansion', () => {
  const sampleOrder = {
    id: 'ord-p4-uuid-101',
    order_number: 'ORD-P4-987654',
    customer_id: 'a0000000-0000-0000-0000-000000000001',
    order_status: 'CONFIRMED',
    delivery_mode: 'EXPRESS_30M',
    total_mrp: 499,
    total_discount: 0,
    delivery_fee: 49,
    grand_total: 499,
    payment_method: 'CARD',
    payment_status: 'PAID',
    eta_minutes: 30,
    created_at: new Date().toISOString(),
    delivery_address: {
      label: 'Home',
      recipient_name: 'Mrunal Sheth',
      phone: '9876543210',
      address_line: 'Flat 302, Venus Parkland, Vejalpur',
      city: 'Ahmedabad',
      pincode: '380051'
    },
    items: [
      {
        id: 'oi-1',
        listing_id: 'lst-1',
        product_name: 'Aashirvaad Superior MP Atta 5kg',
        quantity: 1,
        unit_price: 240,
        total_price: 240,
        store_name: 'Shabbir Kirana Store'
      },
      {
        id: 'oi-2',
        listing_id: 'lst-2',
        product_name: 'Amul Gold Milk 500ml',
        quantity: 2,
        unit_price: 33,
        total_price: 66,
        store_name: 'Shabbir Kirana Store'
      }
    ],
    seller_orders: [
      {
        id: 'so-1',
        store_id: 'st-1',
        store_name: 'Shabbir Kirana Store',
        status: 'CONFIRMED',
        subtotal: 306,
        items: []
      }
    ]
  };

  it('1. OrderAPI exports all 8 Phase 4 Enterprise Order Methods', () => {
    expect(typeof OrderAPI.getOrderPayment).toBe('function');
    expect(typeof OrderAPI.downloadInvoice).toBe('function');
    expect(typeof OrderAPI.cancelPreview).toBe('function');
    expect(typeof OrderAPI.cancelConfirm).toBe('function');
    expect(typeof OrderAPI.validateReorder).toBe('function');
    expect(typeof OrderAPI.getOrderItems).toBe('function');
    expect(typeof OrderAPI.getShipmentPackage).toBe('function');
    expect(typeof OrderAPI.getDeliveryEta).toBe('function');
  });

  it('2. OrderStatusView renders live tracking, invoice button, and Phase 4 action controls', () => {
    const html = renderToString(
      <MemoryRouter>
        <OrderStatusView
          order={sampleOrder}
          onBackToOrders={() => {}}
          showToast={() => {}}
        />
      </MemoryRouter>
    );

    // Verify Order Information
    expect(html).toContain('ORD-P4-987654');
    expect(html).toContain('Shabbir Kirana Store');
    expect(html).toContain('Aashirvaad Superior MP Atta');
    expect(html).toContain('₹499.00');

    // Verify Phase 4 Action Buttons
    expect(html).toContain('Download / View Tax Invoice');
    expect(html).toContain('Reorder Items');
    expect(html).toContain('Cancel Order');
  });

  it('3. OrdersView renders order cards with Phase 4 cancel and reorder triggers', () => {
    const html = renderToString(
      <MemoryRouter>
        <OrdersView
          orders={[sampleOrder]}
          initialView="orders"
          onSelectOrder={() => {}}
          onCancelOrder={() => {}}
          onReorder={() => {}}
        />
      </MemoryRouter>
    );

    expect(html).toContain('ORD-P4-987654');
    expect(html).toContain('Cancel order');
    expect(html).toContain('Shabbir Kirana Store');
  });

  it('4. OrdersView renders order history search and completed filters', () => {
    const deliveredOrder = {
      ...sampleOrder,
      id: 'ord-del-1',
      order_number: 'ORD-DEL-123456',
      order_status: 'DELIVERED'
    };

    const html = renderToString(
      <MemoryRouter>
        <OrdersView
          orders={[deliveredOrder]}
          initialView="orderhistory"
          onSelectOrder={() => {}}
          onCancelOrder={() => {}}
          onReorder={() => {}}
        />
      </MemoryRouter>
    );

    expect(html).toContain('ORD-DEL-123456');
    expect(html).toContain('Reorder');
    expect(html).toContain('Order History');
  });
});
