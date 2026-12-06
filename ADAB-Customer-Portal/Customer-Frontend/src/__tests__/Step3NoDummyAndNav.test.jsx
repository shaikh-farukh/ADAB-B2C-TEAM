import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import fs from 'fs';
import path from 'path';
import App from '../App.jsx';
import PointsView from '../components/PointsView.jsx';
import AccountSidebar from '../components/AccountSidebar.jsx';
import AccountPage from '../pages/AccountPage.jsx';

describe('Step 3: Remove Dummy Data & Fix Frontend Navigation', () => {
  it('PointsView defaults to 0 points instead of 2840 when no data is provided', () => {
    const html = renderToString(<PointsView />);
    expect(html).toContain('>0<');
    expect(html).not.toContain('2,840');
    expect(html).not.toContain('2840');
  });

  it('AccountSidebar wires ADAB Wallet and Coupons & Offers and removes Pay Later placeholder', () => {
    const html = renderToString(
      <AccountSidebar
        currentUser={{ id: 'u1', name: 'Test User' }}
        walletBalance={125}
      />
    );
    expect(html).toContain('ADAB Wallet');
    expect(html).toContain('125');
    expect(html).toContain('Coupons &amp; Offers');
    expect(html).not.toContain('Pay Later (0% EMI)');
    expect(html).not.toContain('Under Construction');
  });

  it('AccountPage dashboard has ADAB Wallet & Coupons & Offers without Under Construction placeholders', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/account']}>
        <AccountPage walletBalance={250} />
      </MemoryRouter>
    );
    expect(html).toContain('ADAB Wallet');
    expect(html).toContain('Coupons &amp; Offers');
    expect(html).not.toContain('Under Construction');
    expect(html).not.toContain('Coupons &amp; Pay Later');
  });

  it('App /offers route does not render the placeholder box and Orders nav omits red dot when no active order', () => {
    const html = renderToString(
      <MemoryRouter initialEntries={['/offers']}>
        <App />
      </MemoryRouter>
    );
    expect(html).not.toContain('Ready for upcoming roadmap screens');
    expect(html).not.toContain('bg-brand-coral rounded-full');
  });

  it('ProductDetailPage removes fake Alex M. / Sarah J. reviews and includes No reviews yet empty state', () => {
    const pdpSource = fs.readFileSync(
      path.resolve(import.meta.dirname, '../pages/ProductDetailPage.jsx'),
      'utf-8'
    );
    expect(pdpSource).not.toContain('Alex M.');
    expect(pdpSource).not.toContain('Sarah J.');
    expect(pdpSource).toContain('No reviews yet');
  });

  it('LoginPage gates demo mock Google sign-in behind non-production builds', () => {
    const loginSource = fs.readFileSync(
      path.resolve(import.meta.dirname, '../pages/LoginPage.jsx'),
      'utf-8'
    );
    expect(loginSource).toContain('isProductionBuild');
    expect(loginSource).toContain('showGoogleSignIn');
  });

  it('AccountSidebar shows user initial by default before a photo or preset avatar is set', () => {
    const htmlInitial = renderToString(
      <AccountSidebar currentUser={{ id: 'u1', name: 'Mahi Sharma', avatar_url: null }} />
    );
    expect(htmlInitial).toContain('>M<');
    expect(htmlInitial).not.toContain('<img');

    const htmlWithAvatar = renderToString(
      <AccountSidebar
        currentUser={{ id: 'u1', name: 'Mahi Sharma', profile_picture_url: 'https://example.com/photo.jpg' }}
      />
    );
    expect(htmlWithAvatar).toContain('<img');
    expect(htmlWithAvatar).toContain('https://example.com/photo.jpg');
  });

  it('Unused duplicate pages ProductPage.jsx and NotificationsPage.jsx have been deleted', () => {
    expect(fs.existsSync(path.resolve(import.meta.dirname, '../pages/ProductPage.jsx'))).toBe(false);
    expect(fs.existsSync(path.resolve(import.meta.dirname, '../pages/NotificationsPage.jsx'))).toBe(false);
  });
});
