import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import CheckoutView from '../components/CheckoutView.jsx';
import { CheckoutAPI } from '../services/api.js';

describe('Phase 2 Frontend: Multi-Seller Checkout & Idempotent Order Locking', () => {
  const mockCartData = {
    items: [
      {
        cart_item_id: 'ci-1',
        product_name: 'Organic Desi Ghee 1L',
        store_name: 'Shabbir Kirana Store',
        quantity: 2,
        sell_price: 450
      },
      {
        cart_item_id: 'ci-2',
        product_name: 'Fresh Onion 1kg',
        store_name: 'Balaji Fresh Mart',
        quantity: 1,
        sell_price: 40
      }
    ],
    summary: {
      subtotal: 940,
      discount: 0,
      grand_total: 940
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

  it('1. CheckoutAPI client exports all 7 Phase 2 enterprise methods', () => {
    expect(typeof CheckoutAPI.getSummary).toBe('function');
    expect(typeof CheckoutAPI.lockAddress).toBe('function');
    expect(typeof CheckoutAPI.selectDeliverySlot).toBe('function');
    expect(typeof CheckoutAPI.selectShippingMethod).toBe('function');
    expect(typeof CheckoutAPI.selectPaymentMethod).toBe('function');
    expect(typeof CheckoutAPI.validateCheckout).toBe('function');
    expect(typeof CheckoutAPI.checkIdempotency).toBe('function');
  });

  it('2. Renders Delivery Time Slot selection only when Same-Day delivery is chosen, and hides it for instant delivery', () => {
    // 2.1 When Same-Day delivery is chosen from cart tab:
    const sameDayHtml = renderToString(
      <CheckoutView
        cartData={mockCartData}
        selectedDeliveryAddress={sampleAddress}
        initialDeliverySpeed="SAME_DAY"
        onPlaceOrder={() => {}}
        onBackToCart={() => {}}
      />
    );

    expect(sameDayHtml).toContain('Select Delivery Time Slot');
    expect(sameDayHtml).toContain('Same-Day Delivery');
    expect(sameDayHtml).toContain('Available Time Slots');
    expect(sameDayHtml).not.toContain('Choose Delivery Speed');

    // 2.2 When Instant (30-Min Express) delivery is chosen from cart tab:
    const expressHtml = renderToString(
      <CheckoutView
        cartData={mockCartData}
        selectedDeliveryAddress={sampleAddress}
        initialDeliverySpeed="EXPRESS_30M"
        onPlaceOrder={() => {}}
        onBackToCart={() => {}}
      />
    );

    expect(expressHtml).not.toContain('Select Delivery Time Slot');
    expect(expressHtml).not.toContain('Choose Delivery Speed');
    expect(expressHtml).toContain('Payment Method');
  });

  it('3. Renders Payment Method selection (Step 2) with Pay Online & Cash on Delivery', () => {
    const html = renderToString(
      <CheckoutView
        cartData={mockCartData}
        selectedDeliveryAddress={sampleAddress}
        onPlaceOrder={() => {}}
        onBackToCart={() => {}}
      />
    );

    expect(html).toContain('Payment Method');
    expect(html).toContain('Pay Online');
    expect(html).toContain('Cash on Delivery');
    expect(html).toContain('100% Secure');
  });

  it('4. Renders Order Review and Total Payable in sticky right-rail bill breakdown', () => {
    const html = renderToString(
      <CheckoutView
        cartData={mockCartData}
        selectedDeliveryAddress={sampleAddress}
        onPlaceOrder={() => {}}
        onBackToCart={() => {}}
      />
    );

    expect(html).toContain('Review Items &amp; Total');
    expect(html).toContain('Items Subtotal');
    expect(html).toContain('Delivery Fee');
    expect(html).toContain('Total Payable');
    expect(html).toContain('Organic Desi Ghee 1L');
    expect(html).toContain('Fresh Onion 1kg');
  });

  it('5. Renders delivery destination card and return to basket action', () => {
    const html = renderToString(
      <CheckoutView
        cartData={mockCartData}
        selectedDeliveryAddress={sampleAddress}
        onPlaceOrder={() => {}}
        onBackToCart={() => {}}
      />
    );

    expect(html).toContain('Delivery Destination');
    expect(html).toContain('Return to Basket');
  });
});
