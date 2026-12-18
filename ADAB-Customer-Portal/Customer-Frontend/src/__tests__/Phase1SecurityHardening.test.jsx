// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MockAdapter from 'axios-mock-adapter';
import fs from 'fs';
import path from 'path';
import api from '../api/api';
import { getAuthHeaders, AuthAPI } from '../services/api';
import App from '../App.jsx';

describe('Phase 1 Security Hardening (Frontend)', () => {
  let mock;

  beforeEach(() => {
    window.scrollTo = vi.fn();
    localStorage.clear();
    mock = new MockAdapter(api);
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    if (mock) mock.restore();
  });

  it('sends Authorization Bearer JWT without x-user-id / x-customer-id / x-session-token when logged in', async () => {
    localStorage.setItem('adab_auth_token', 'jwt.test.token');
    localStorage.setItem('adab_user_id', '11111111-1111-4111-8111-111111111111');
    localStorage.setItem('adab_session_token', 'guest_tok_123');
    localStorage.setItem('adab_selected_address', JSON.stringify({ pincode: '560001', city: 'Bengaluru' }));

    let capturedHeaders = null;
    mock.onGet('/customers/me').reply((config) => {
      capturedHeaders = config.headers;
      return [200, { success: true, data: {} }];
    });

    await api.get('/customers/me');

    expect(capturedHeaders['Authorization']).toBe('Bearer jwt.test.token');
    expect(capturedHeaders['x-user-id']).toBeUndefined();
    expect(capturedHeaders['x-customer-id']).toBeUndefined();
    expect(capturedHeaders['x-session-token']).toBeUndefined();
    expect(capturedHeaders['x-customer-pincode']).toBe('560001');
  });

  it('sends x-session-token (and auto-initializes it on cart requests) for guests without spoofable headers', async () => {
    localStorage.setItem('adab_user_id', '11111111-1111-4111-8111-111111111111');

    let capturedHeaders = null;
    mock.onGet('/cart').reply((config) => {
      capturedHeaders = config.headers;
      return [200, { status: 'success', data: { items: [], summary: {} } }];
    });

    await api.get('/cart');

    expect(capturedHeaders['Authorization']).toBeUndefined();
    expect(capturedHeaders['x-user-id']).toBeUndefined();
    expect(capturedHeaders['x-customer-id']).toBeUndefined();
    expect(capturedHeaders['x-session-token']).toMatch(/^session_/);
    expect(localStorage.getItem('adab_session_token')).toBe(capturedHeaders['x-session-token']);
  });

  it('getAuthHeaders omits x-user-id and x-customer-id for both logged-in users and guests', () => {
    localStorage.setItem('adab_user_id', '11111111-1111-4111-8111-111111111111');
    localStorage.setItem('adab_session_token', 'guest_abc');
    const guestHeaders = getAuthHeaders();
    expect(guestHeaders['x-user-id']).toBeUndefined();
    expect(guestHeaders['x-customer-id']).toBeUndefined();
    expect(guestHeaders['x-session-token']).toBe('guest_abc');

    localStorage.setItem('adab_auth_token', 'jwt.abc.xyz');
    const authHeaders = getAuthHeaders();
    expect(authHeaders['Authorization']).toBe('Bearer jwt.abc.xyz');
    expect(authHeaders['x-user-id']).toBeUndefined();
    expect(authHeaders['x-customer-id']).toBeUndefined();
  });

  it('logout calls POST /auth/logout before clearing local storage and shows success toast on 200', async () => {
    const user = { id: '11111111-1111-4111-8111-111111111111', name: 'Alice', email: 'alice@adabtest.com' };
    localStorage.setItem('adab_auth_token', 'live.jwt.token');
    localStorage.setItem('adab_user', JSON.stringify(user));
    localStorage.setItem('adab_user_id', user.id);
    localStorage.setItem('adab_session_token', 'old_guest_session');

    let authHeaderDuringLogout = null;
    const logoutSpy = vi.spyOn(AuthAPI, 'logout').mockImplementation(async () => {
      authHeaderDuringLogout = localStorage.getItem('adab_auth_token');
      return { success: true, message: 'Logged out successfully.' };
    });

    mock.onGet(/\/catalog\/.*/).reply(200, { success: true, data: [] });
    mock.onGet('/cart').reply(200, { status: 'success', data: { items: [], stores: [], summary: { subtotal: 0, grand_total: 0 } } });
    mock.onGet(/\/customers\/.*/).reply(200, { success: true, data: [] });
    mock.onGet(/\/orders.*/).reply(200, { success: true, data: [] });
    mock.onGet(/\/wishlist.*/).reply(200, { success: true, data: [] });
    mock.onGet(/\/rewards.*/).reply(200, { success: true, data: {} });

    render(
      <MemoryRouter initialEntries={['/account']}>
        <App />
      </MemoryRouter>
    );

    const logoutBtns = await screen.findAllByRole('button', { name: /log ?out|sign ?out/i });
    fireEvent.click(logoutBtns[0]);

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
    });
    expect(authHeaderDuringLogout).toBe('live.jwt.token');
    expect(localStorage.getItem('adab_auth_token')).toBeNull();
    expect(localStorage.getItem('adab_user')).toBeNull();
    expect(localStorage.getItem('adab_user_id')).toBeNull();
    expect(localStorage.getItem('adab_session_token')).not.toBe('old_guest_session');
    expect(await screen.findByText('You have been logged out successfully.')).toBeInTheDocument();
  });

  it('logout clears local auth state even when server logout fails and does not show success message', async () => {
    const user = { id: '11111111-1111-4111-8111-111111111111', name: 'Alice', email: 'alice@adabtest.com' };
    localStorage.setItem('adab_auth_token', 'live.jwt.token');
    localStorage.setItem('token', 'legacy.token');
    localStorage.setItem('adab_user', JSON.stringify(user));
    localStorage.setItem('adab_user_id', user.id);

    const logoutSpy = vi.spyOn(AuthAPI, 'logout').mockRejectedValue(new Error('Network error'));
    mock.onGet(/\/catalog\/.*/).reply(200, { success: true, data: [] });
    mock.onGet('/cart').reply(200, { status: 'success', data: { items: [], stores: [], summary: { subtotal: 0, grand_total: 0 } } });
    mock.onGet(/\/customers\/.*/).reply(200, { success: true, data: [] });
    mock.onGet(/\/orders.*/).reply(200, { success: true, data: [] });
    mock.onGet(/\/wishlist.*/).reply(200, { success: true, data: [] });
    mock.onGet(/\/rewards.*/).reply(200, { success: true, data: {} });

    render(
      <MemoryRouter initialEntries={['/account']}>
        <App />
      </MemoryRouter>
    );

    const logoutBtns = await screen.findAllByRole('button', { name: /log ?out|sign ?out/i });
    fireEvent.click(logoutBtns[0]);

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
    });
    expect(localStorage.getItem('adab_auth_token')).toBeNull();
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('adab_user')).toBeNull();
    expect(localStorage.getItem('adab_user_id')).toBeNull();
    expect(screen.queryByText('You have been logged out successfully.')).toBeNull();
    expect(
      await screen.findByText(/server session revocation could not be confirmed/i)
    ).toBeInTheDocument();
  });

  it('LoginPage gates demo mock Google auth behind DEV && VITE_ENABLE_DEMO_AUTH === "true"', () => {
    const loginSource = fs.readFileSync(
      path.resolve(import.meta.dirname, '../pages/LoginPage.jsx'),
      'utf-8'
    );
    expect(loginSource).toContain("import.meta.env?.VITE_ENABLE_DEMO_AUTH === 'true'");
    expect(loginSource).toContain('import.meta.env?.DEV');
    expect(loginSource).toContain('isDemoAuthEnabled');
    expect(loginSource).toContain('handleGoogleCredentialResponse');
    expect(loginSource).toContain('handleGoogleTokenSuccess');
  });
});
