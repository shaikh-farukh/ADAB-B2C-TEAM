// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, useLocation } from 'react-router-dom';
import fs from 'fs';
import path from 'path';
import { resolveFallbackBackTarget } from '../utils/navigation.js';
import App from '../App.jsx';
import ReturnsView from '../components/ReturnsView.jsx';
import ReviewsView from '../components/ReviewsView.jsx';
import HelpSupportView from '../components/HelpSupportView.jsx';
import PointsView from '../components/PointsView.jsx';
import NotificationsView from '../components/NotificationsView.jsx';
import LocationModal from '../components/layout/LocationModal.jsx';

vi.mock('../api/api.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      ...actual.api,
      get: vi.fn().mockResolvedValue({ data: { success: true, data: [] } }),
      post: vi.fn().mockResolvedValue({ data: { success: true, data: {} } }),
    },
    clearApiCache: vi.fn(),
  };
});

function LocationProbe() {
  const loc = useLocation();
  return <div data-testid="current-path">{loc.pathname}</div>;
}

describe('Phase 2 Navigation & App Shell Regressions', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({ idx: 0 }, '', '/');
  });

  afterEach(() => {
    cleanup();
  });

  it('1. resolveFallbackBackTarget returns "account" for EVERY Account tile when arriving from Account', () => {
    const accountTiles = [
      'orders',
      'wallet',
      'payments',
      'offers',
      'wishlist',
      'returns',
      'reviews',
      'help',
      'messages',
      'support',
      'points',
      'rewards',
      'addresses',
      'profile',
      'notifications',
    ];

    for (const tile of accountTiles) {
      expect(resolveFallbackBackTarget(tile, true)).toBe('account');
    }

    // Track & order history return to orders; checkout returns to cart
    expect(resolveFallbackBackTarget('track', true)).toBe('orders');
    expect(resolveFallbackBackTarget('orderhistory', true)).toBe('orders');
    expect(resolveFallbackBackTarget('checkout', false)).toBe('cart');
    expect(resolveFallbackBackTarget('brands/amul', false)).toBe('brands');

    // Deep links to public pages without Account state fall back to home
    expect(resolveFallbackBackTarget('offers', false)).toBe('home');
    expect(resolveFallbackBackTarget('browse', false)).toBe('home');
  });

  it('2. Account -> Coupons & Offers (/offers) -> Back returns to /account (fallback & history)', () => {
    window.history.replaceState({ idx: 0 }, '', '/offers');
    render(
      <MemoryRouter initialEntries={[{ pathname: '/offers', state: { fromAccount: true } }]}>
        <LocationProbe />
        <App />
      </MemoryRouter>
    );

    const backBtn = screen.getByRole('button', { name: 'Go back' });
    fireEvent.click(backBtn);

    expect(screen.getByTestId('current-path')).toHaveTextContent('/account');
  });

  it('3. No duplicate back buttons inside Account sub-views when shell owns back (onBack omitted)', () => {
    const views = [
      { name: 'ReturnsView', html: renderToString(<ReturnsView />) },
      { name: 'ReviewsView', html: renderToString(<ReviewsView />) },
      { name: 'HelpSupportView', html: renderToString(<HelpSupportView />) },
      { name: 'PointsView', html: renderToString(<PointsView />) },
      { name: 'NotificationsView', html: renderToString(<NotificationsView notifications={[]} />) },
    ];

    for (const { name, html } of views) {
      expect(html, `${name} must not render an internal back arrow when onBack is omitted`).not.toContain('title="Back to Account"');
      expect(html, `${name} must not render an internal back button when onBack is omitted`).not.toContain('aria-label="Back to Account"');
    }

    // AccountPage removes the 3 duplicate "← Back to Dashboard" buttons
    const accountSrc = fs.readFileSync(
      path.resolve(import.meta.dirname, '../pages/AccountPage.jsx'),
      'utf-8'
    );
    expect(accountSrc).not.toContain('← Back to Dashboard');
    expect(accountSrc).toContain('Back to Overview');

    // ProductDetailPage removes duplicate "← Back" button from breadcrumb
    const pdpSrc = fs.readFileSync(
      path.resolve(import.meta.dirname, '../pages/ProductDetailPage.jsx'),
      'utf-8'
    );
    expect(pdpSrc).not.toContain('<ArrowLeft');
  });

  it('4. App shell has single back button on /points, /offers, /returns, /reviews, /help, /notifications', () => {
    const paths = ['/points', '/offers', '/returns', '/reviews', '/help', '/notifications'];
    for (const p of paths) {
      const html = renderToString(
        <MemoryRouter initialEntries={[{ pathname: p, state: { fromAccount: true } }]}>
          <App />
        </MemoryRouter>
      );
      const goBackCount = (html.match(/aria-label="Go back"/g) || []).length;
      expect(goBackCount, `Expected exactly 1 shell back button on ${p}`).toBe(1);
    }
  });

  it('5. Guest LocationModal works without login and gives instant pincode hint', () => {
    const onSelectGuestLocation = vi.fn();
    render(
      <LocationModal
        isOpen
        onClose={() => {}}
        isLoggedIn={false}
        onSelectGuestLocation={onSelectGuestLocation}
      />
    );

    const input = screen.getByLabelText('6-digit Pincode');
    fireEvent.change(input, { target: { value: '380009' } });
    expect(screen.getByText(/Ahmedabad/)).toBeInTheDocument();
  });

  it('6. 1-second guest auto-redirect to /login has been removed from App.jsx', () => {
    const appSrc = fs.readFileSync(
      path.resolve(import.meta.dirname, '../App.jsx'),
      'utf-8'
    );
    expect(appSrc).not.toContain('hasAutoPromptedLoginRef');
  });
});
