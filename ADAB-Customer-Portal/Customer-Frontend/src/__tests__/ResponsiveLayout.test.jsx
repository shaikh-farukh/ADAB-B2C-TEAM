import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import fs from 'fs';
import path from 'path';
import App from '../App.jsx';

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

describe('Responsive Layout & Dynamic Viewport Containment', () => {
  const indexCss = fs.readFileSync(path.resolve(import.meta.dirname, '../index.css'), 'utf-8');
  const appCss = fs.readFileSync(path.resolve(import.meta.dirname, '../App.css'), 'utf-8');

  it('1. Enforces global viewport containment with overflow-x clipping in CSS', () => {
    // html, body, and #root must contain horizontal overflow
    expect(indexCss).toMatch(/html\s*\{[^}]*overflow-x:\s*clip/);
    expect(indexCss).toMatch(/body\s*\{[^}]*overflow-x:\s*clip/);
    expect(appCss).toMatch(/#root\s*\{[^}]*overflow-x:\s*clip/);
    expect(indexCss).toMatch(/body\s*\{[^}]*max-width:\s*100%/);
  });

  it('2. Configures responsive navigation (.site-nav-inner) to prevent horizontal blowout', () => {
    // site-nav-inner must scale from 900px upwards without fixed min-width bottlenecks
    expect(indexCss).toMatch(/\.site-nav-inner\s*\{[^}]*width:\s*100%/);
    expect(indexCss).toMatch(/\.site-nav-inner\s*\{[^}]*justify-content:\s*space-between/);
    expect(indexCss).toMatch(/\.site-links\s*\{[^}]*min-width:\s*0/);
    expect(indexCss).toMatch(/\.site-link\s*\{[^}]*white-space:\s*nowrap/);
  });

  it('3. Renders full-width App Header (#appHeader) and root container with no overflow clipping escape', () => {
    const html = renderToString(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    // Root wrapper has full width and overflow containment
    expect(html).toContain('w-full max-w-full overflow-x-clip');

    // App header has full-width classes
    expect(html).toContain('id="appHeader"');
    expect(html).toContain('w-full max-w-full');
  });

  it('4. Provides responsive text hiding and truncation on action buttons', () => {
    const html = renderToString(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );

    // Search action button text hides on compact desktop views
    expect(html).toContain('class="hidden min-[1440px]:inline">Search</span>');

    // Signup button hides text on compact desktop views
    expect(html).toContain('class="hidden lg:inline">Sign Up</span>');
  });

  it('5. Ensures .page container scales fluidly at 100% width across breakpoints without side whitespace', () => {
    // All viewports scale fluidly to 100% width without narrow centered bottlenecks
    expect(indexCss).toMatch(/\.page\s*\{[^}]*width:\s*100%/);
    expect(indexCss).toMatch(/@media\s*\(min-width:\s*900px\)\s*\{[\s\S]*?\.page\s*\{[^}]*max-width:\s*100%/);
    expect(indexCss).toMatch(/@media\s*\(min-width:\s*1440px\)\s*\{[\s\S]*?\.page\s*\{[^}]*max-width:\s*100%/);
    expect(indexCss).toMatch(/@media\s*\(min-width:\s*1440px\)\s*\{[\s\S]*?\.site-nav-inner\s*\{[^}]*max-width:\s*100%/);
  });

  it('6. Supports vertical dynamic viewport (100dvh) and compact mobile landscape orientation', () => {
    expect(appCss).toContain('min-height: 100dvh');
    expect(indexCss).toContain('min-height: 100dvh');
    expect(indexCss).toMatch(/@media\s*\(max-height:\s*540px\)/);
    expect(indexCss).toMatch(/@media\s*\(min-width:\s*900px\)\s*and\s*\(max-height:\s*540px\)/);
  });

  it('7. Prevents bottom-nav/floating-cart overlap and aligns subpage-header sticky offsets', () => {
    expect(indexCss).toMatch(/\.bottom-nav\s*\{[^}]*width:\s*100%/);
    expect(indexCss).toContain('.float-cart.float-cart--above-pdp');
    expect(indexCss).toMatch(/@media\s*\(min-width:\s*1440px\)\s*\{[\s\S]*?\.subpage-header\s*\{[^}]*top:\s*68px/);

    const html = renderToString(
      <MemoryRouter>
        <App />
      </MemoryRouter>
    );
    expect(html).toContain('min-[900px]:pb-8');
    expect(html).not.toContain('id="appHeader" className="app-header sticky');
  });

  it('8. Ensures BrowsePage sidebar scrolls vertically and ProductDetailPage clears bottom-nav', () => {
    const browseSrc = fs.readFileSync(path.resolve(import.meta.dirname, '../pages/BrowsePage.jsx'), 'utf-8');
    const pdpSrc = fs.readFileSync(path.resolve(import.meta.dirname, '../pages/ProductDetailPage.jsx'), 'utf-8');

    expect(browseSrc).toContain('overflow-y-auto');
    expect(browseSrc).toContain('grid-cols-2');
    expect(browseSrc).toContain('flex-col sm:flex-row sm:items-center justify-between');
    expect(pdpSrc).toContain('bottom-[62px]');
    expect(pdpSrc).toContain('md:col-span-2');
  });

  it('9. Keeps mobile hero compact with horizontal popular chips and unobstructed banner arrows', () => {
    const appSrc = fs.readFileSync(path.resolve(import.meta.dirname, '../App.jsx'), 'utf-8');
    const homeSrc = fs.readFileSync(path.resolve(import.meta.dirname, '../pages/HomePage.jsx'), 'utf-8');

    expect(appSrc).toContain('overflow-x-auto hide-scroll flex-nowrap sm:flex-wrap');
    expect(appSrc).toContain('rounded-b-[24px] min-[900px]:rounded-none');
    expect(homeSrc).toContain('hidden sm:flex absolute left-3');
    expect(homeSrc).toContain('hidden sm:flex absolute right-3');
  });
});
