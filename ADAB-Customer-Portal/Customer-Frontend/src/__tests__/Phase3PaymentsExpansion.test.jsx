import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CheckoutView from '../components/CheckoutView.jsx';
import AccountSidebar from '../components/AccountSidebar.jsx';
import AccountPage from '../pages/AccountPage.jsx';
import { PaymentAPI, CustomerAPI, WebhookAPI } from '../services/api.js';

describe('Phase 3 Frontend: Production Payments, Webhook Engine & Saved Instruments', () => {
  const mockCartData = {
    items: [
      {
        cart_item_id: 'ci-1',
        product_name: 'Organic Desi Ghee 1L',
        store_name: 'Shabbir Kirana Store',
        quantity: 2,
        sell_price: 450
      }
    ],
    summary: {
      subtotal: 900,
      discount: 0,
      grand_total: 900
    }
  };

  const sampleAddress = {
    id: 'addr-101',
    label: 'Home',
    recipient_name: 'Mrunal Sheth',
    phone: '9876543210',
    address_line: 'Flat 402, Green Valley Apt, Ring Road',
    city: 'Surat',
    state: 'Gujarat',
    pincode: '395007'
  };

  const mockUser = {
    id: 'a0000000-0000-0000-0000-000000000001',
    name: 'Mrunal Sheth',
    email: 'mrunal@example.com',
    phone: '9876543210',
    loyalty_tier: 'GOLD'
  };

  it('1. PaymentAPI exports all Phase 3 payment methods', () => {
    expect(typeof PaymentAPI.getProviders).toBe('function');
    expect(typeof PaymentAPI.createPaymentOrder).toBe('function');
    expect(typeof PaymentAPI.getStatus).toBe('function');
    expect(typeof PaymentAPI.capturePayment).toBe('function');
    expect(typeof PaymentAPI.cancelPayment).toBe('function');
    expect(typeof PaymentAPI.refundPayment).toBe('function');
    expect(typeof PaymentAPI.getRefunds).toBe('function');
    expect(typeof PaymentAPI.replayWebhook).toBe('function');
    expect(typeof PaymentAPI.confirm).toBe('function');
    expect(typeof PaymentAPI.retry).toBe('function');
  });

  it('2. CustomerAPI exports saved payment method management methods', () => {
    expect(typeof CustomerAPI.getPaymentMethods).toBe('function');
    expect(typeof CustomerAPI.getPaymentMethodById).toBe('function');
    expect(typeof CustomerAPI.addPaymentMethod).toBe('function');
    expect(typeof CustomerAPI.updatePaymentMethod).toBe('function');
    expect(typeof CustomerAPI.setDefaultPaymentMethod).toBe('function');
    expect(typeof CustomerAPI.deletePaymentMethod).toBe('function');
  });

  it('3. WebhookAPI client exports replay method', () => {
    expect(typeof WebhookAPI.replay).toBe('function');
  });

  it('4. CheckoutView renders online payment options and payment gateway integrations', () => {
    const html = renderToString(
      <CheckoutView
        cartData={mockCartData}
        selectedDeliveryAddress={sampleAddress}
        onPlaceOrder={() => {}}
        onBackToCart={() => {}}
      />
    );

    // Verify online payment channel selections
    expect(html).toContain('Pay Online');
    expect(html).toContain('Cash on Delivery');
  });

  it('5. AccountSidebar renders Payment Methods navigation item', () => {
    const html = renderToString(
      <AccountSidebar
        currentUser={mockUser}
        activeTab="account"
        activeView="payments"
        onNavigate={() => {}}
        onSelectView={() => {}}
      />
    );

    expect(html).toContain('Payment Methods');
    expect(html).toContain('fa-credit-card');
  });
});
