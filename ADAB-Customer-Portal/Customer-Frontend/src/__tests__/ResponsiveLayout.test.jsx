import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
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
  const indexCss = fs.readFileSync(path.resolve(__dirname, '../index.css'), 'utf-8');
  const appCss = fs.readFileSync(path.resolve(__dirname, '../App.css'), 'utf-8');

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
    expect(html).toContain('class="hidden xl:inline">Search</span>');

    // Signup button hides text on compact desktop views
    expect(html).toContain('class="hidden lg:inline">Sign Up</span>');
  });

  it('5. Ensures .page container scales dynamically across breakpoints', () => {
    // Mobile/tablet scale to 100% width
    expect(indexCss).toMatch(/\.page\s*\{[^}]*width:\s*100%/);
    expect(indexCss).toMatch(/@media\s*\(min-width:\s*900px\)\s*\{[\s\S]*?\.page\s*\{[^}]*max-width:\s*1440px/);
    expect(indexCss).toMatch(/@media\s*\(min-width:\s*1440px\)\s*\{[\s\S]*?\.page\s*\{[^}]*max-width:\s*1600px/);
  });
});
