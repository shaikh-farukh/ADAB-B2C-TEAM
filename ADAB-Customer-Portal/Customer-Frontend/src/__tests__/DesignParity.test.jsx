import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import App from '../App.jsx';
import CartView from '../components/CartView.jsx';
import FloatingCartBar from '../components/FloatingCartBar.jsx';

// Mock CartAPI to prevent network calls during SSR test
vi.mock('../services/api.js', () => ({
  CartAPI: {
    getCart: vi.fn().mockResolvedValue({
      status: 'success',
      data: {
        cart: { id: 'c1', coupon_code: null },
        items: [],
        stores: [],
        summary: { subtotal: 0, grand_total: 0, delivery_fee: 0 }
      }
    }),
    getCoupons: vi.fn().mockResolvedValue({
      status: 'success',
      data: { coupons: [] }
    }),
    updateItem: vi.fn(),
    applyCoupon: vi.fn(),
    removeCoupon: vi.fn(),
    validateCart: vi.fn()
  },
  CheckoutAPI: {
    placeOrder: vi.fn()
  }
}));

describe('Day 2 Frontend Task 4: UI Design Parity with unified-customer-portal-demo.html', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('1. Renders Website Top Navigation (.site-nav) with logo, location/ETA, persistent search, secondary category row, and right actions', () => {
    const html = renderToString(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    // Top Navigation Header
    expect(html).toContain('id="siteNav"');
    expect(html).toContain('site-nav');
    expect(html).toContain('site-nav-inner');
    expect(html).toContain('site-logo');
    expect(html).toContain('/images/adab-logo.png');

    // Location & ETA + persistent search
    expect(html).toContain('14–45 min');
    expect(html).toContain('id="global-search-input"');

    // Secondary row (CategoryBar): Categories, Offers, Shops, Brands
    expect(html).toContain('Categories');
    expect(html).toContain('Offers');
    expect(html).toContain('Shops');
    expect(html).toContain('Brands');

    // Primary right actions
    expect(html).toContain('site-actions');
    expect(html).toContain('Wishlist');
    expect(html).toContain('id="navAuth"');
    expect(html).toContain('Login');
    expect(html).toContain('Cart');
  });

  it('2. Renders clean 5-tab mobile bottom nav without clipped legacy You label', () => {
    const html = renderToString(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    expect(html).toContain('grid-cols-5');
    expect(html).toContain('Home');
    expect(html).toContain('Categories');
    expect(html).toContain('Shops');
    expect(html).toContain('Orders');
    expect(html).toContain('Account');
  });

  it('3. Renders Desktop Footer (.site-footer) with columns and copyright', () => {
    const html = renderToString(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    expect(html).toContain('class="site-footer"');
    expect(html).toContain('site-footer-inner');
    expect(html).toContain('Supporting neighbourhood businesses');
    expect(html).toContain('© 2026 ADAB');
  });

  it('4. FloatingCartBar adheres 100% to demo classes, typography, and structure', () => {
    const html = renderToString(
      <FloatingCartBar
        itemCount={2}
        totalPrice={250}
        storeName="Shri Balaji Supermarket"
        onOpenCart={() => {}}
      />
    );

    expect(html).toContain('id="floatCart"');
    expect(html).toContain('float-cart');
    expect(html).toContain('lucide-shopping-bag');
    expect(html).toContain('id="floatCartCount"');
    expect(html).toContain('2 items');
    expect(html).toContain('id="floatCartStore"');
    expect(html).toContain('Shri Balaji Supermarket');
    expect(html).toContain('id="floatCartTotal"');
    expect(html).toContain('250');
  });

  it('5. CartView adheres 100% to sec-cart, cartFull, bill-row, and button styling', () => {
    const html = renderToString(
      <CartView
        cartData={{
          items: [
            {
              cart_item_id: 'i1',
              product_name: 'Banana Chips',
              sell_price: 30,
              quantity: 2,
              store_name: 'Shri Balaji'
            }
          ],
          summary: { subtotal: 60, grand_total: 89, delivery_fee: 29 }
        }}
      />
    );

    expect(html).toContain('id="sec-cart"');
    expect(html).toContain('id="cartFull"');
    expect(html).toContain('id="cartItems"');
    expect(html).toContain('id="cartSubtotal"');
    expect(html).toContain('id="cartDelivery"');
    expect(html).toContain('id="cartTotal"');
    expect(html).toContain('id="couponInput"');
    expect(html).toContain('coral-btn');
    expect(html).toContain('id="cartCheckoutBtn"');
    expect(html).toContain('green-btn');
  });
});
