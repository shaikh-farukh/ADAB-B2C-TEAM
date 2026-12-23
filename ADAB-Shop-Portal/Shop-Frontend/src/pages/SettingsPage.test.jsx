import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SettingsPage from './SettingsPage';
import { SellerProvider } from '../context/SellerContext';
import { LanguageProvider } from '../context/LanguageContext';
import sellerService from '../services/sellerService';
import * as audioAlert from '../utils/audioAlert';

// Mock sellerService
vi.mock('../services/sellerService', () => ({
  default: {
    getProfile: vi.fn().mockResolvedValue({
      data: { legal_name: 'Test Owner', entity_type: 'Sole Proprietorship', gstin: '24AAAAA0000A1Z5', pan: 'AAAAA0000A', kyc_status: 'VERIFIED' }
    }),
    getStore: vi.fn().mockResolvedValue({
      data: { id: 'store-123', store_name: 'Test Mart', phone: '9876543210', address_line: 'Ring Road', city: 'Surat', is_online: true }
    }),
    getOnboarding: vi.fn().mockResolvedValue({ data: {} }),
    getDashboardMetrics: vi.fn().mockResolvedValue({ data: {} }),
    getSettings: vi.fn().mockResolvedValue({
      data: {
        soundbox_enabled: true,
        open_time: '08:00',
        close_time: '22:00',
        delivery_radius_km: 12,
        is_online: true
      }
    }),
    updateStore: vi.fn().mockResolvedValue({ success: true }),
    updateProfile: vi.fn().mockResolvedValue({ success: true }),
    updateSettings: vi.fn().mockResolvedValue({ success: true })
  }
}));

// Mock audio alert
vi.spyOn(audioAlert, 'playNotificationChime').mockImplementation(() => {});

describe('SettingsPage Component (Unified 4-Card Settings)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  const renderComponent = () => {
    return render(
      <LanguageProvider>
        <SellerProvider>
          <SettingsPage />
        </SellerProvider>
      </LanguageProvider>
    );
  };

  it('renders all 4 settings cards properly (Profile, Compliance, Operations, Hardware)', async () => {
    renderComponent();

    expect(screen.getByText(/Store Settings/i)).toBeInTheDocument();
    expect(screen.getByText(/Store Profile & Branding/i)).toBeInTheDocument();
    expect(screen.getByText(/Business & Tax Compliance/i)).toBeInTheDocument();
    expect(screen.getByText(/Store Operations & Hours/i)).toBeInTheDocument();
    expect(screen.getByText(/POS & Hardware Preferences/i)).toBeInTheDocument();
  });

  it('does not show fake hardcoded GSTIN/PAN or VERIFIED KYC fallbacks when profile fields are missing', async () => {
    sellerService.getProfile.mockResolvedValueOnce({ data: {} });
    sellerService.getStore.mockResolvedValueOnce({ data: {} });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByLabelText(/GSTIN/i)).toHaveValue('');
    });
    expect(screen.getByLabelText(/Permanent Account Number/i)).toHaveValue('');
    expect(screen.queryByText('24AAACH7409R1ZZ')).not.toBeInTheDocument();
    expect(screen.queryByText('AAACH7409R')).not.toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();
  });

  it('saves store profile (including city) to database via sellerService.updateStore', async () => {
    renderComponent();

    const storeNameInput = screen.getByLabelText(/Store Name/i);
    const cityInput = screen.getByLabelText(/City/i);
    fireEvent.change(storeNameInput, { target: { value: 'Gujarat Mega Mart' } });
    fireEvent.change(cityInput, { target: { value: 'Ahmedabad' } });

    const saveProfileBtn = screen.getByRole('button', { name: /Save Store Profile/i });
    fireEvent.click(saveProfileBtn);

    await waitFor(() => {
      expect(sellerService.updateStore).toHaveBeenCalledWith(
        expect.objectContaining({
          store_name: 'Gujarat Mega Mart',
          city: 'Ahmedabad'
        })
      );
    });
  });

  it('saves editable legal, entity type, GSTIN, and PAN fields via sellerService.updateProfile', async () => {
    renderComponent();

    fireEvent.change(screen.getByLabelText(/Legal \/ Company Name/i), { target: { value: 'Mayank Enterprises Pvt Ltd' } });
    fireEvent.change(screen.getByLabelText(/Entity Type/i), { target: { value: 'Private Limited' } });
    fireEvent.change(screen.getByLabelText(/GSTIN/i), { target: { value: '24aabcm1234a1z9' } });
    fireEvent.change(screen.getByLabelText(/Permanent Account Number/i), { target: { value: 'aabcm1234a' } });

    const saveLegalBtn = screen.getByRole('button', { name: /Save Legal & Tax Details/i });
    fireEvent.click(saveLegalBtn);

    await waitFor(() => {
      expect(sellerService.updateProfile).toHaveBeenCalledWith({
        legal_name: 'Mayank Enterprises Pvt Ltd',
        entity_type: 'Private Limited',
        gstin: '24AABCM1234A1Z9',
        pan: 'AABCM1234A'
      });
    });
  });

  it('saves operations and timings via sellerService.updateSettings', async () => {
    renderComponent();

    const saveOpsBtn = screen.getByRole('button', { name: /Save Operations & Hours/i });
    fireEvent.click(saveOpsBtn);

    await waitFor(() => {
      expect(sellerService.updateSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          open_time: expect.any(String),
          close_time: expect.any(String)
        })
      );
    });
  });

  it('allows merchant to toggle POS thermal receipt width, sync sound alert preference, and test audio chime', async () => {
    renderComponent();

    // Select 80mm roll width
    const roll80Btn = screen.getByText(/80mm/i);
    fireEvent.click(roll80Btn);
    expect(localStorage.getItem('adab_pos_paper_size')).toBe('80mm');

    // Toggle sound off
    const toggleSoundBtn = screen.getByRole('button', { name: /Toggle order arrival chime/i });
    fireEvent.click(toggleSoundBtn);
    expect(localStorage.getItem('adab_sound_enabled')).toBe('false');

    // Click test sound button
    const testSoundBtn = screen.getByRole('button', { name: /Test Sound/i });
    fireEvent.click(testSoundBtn);
    expect(audioAlert.playNotificationChime).toHaveBeenCalledWith(true);

    // Save preferences
    const savePrefsBtn = screen.getByRole('button', { name: /Save Hardware & Notifications/i });
    fireEvent.click(savePrefsBtn);

    await waitFor(() => {
      expect(sellerService.updateSettings).toHaveBeenCalledWith({
        soundbox_enabled: false
      });
    });
  });
});
