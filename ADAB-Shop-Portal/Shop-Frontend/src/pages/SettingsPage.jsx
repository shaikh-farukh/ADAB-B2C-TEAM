import { useState, useEffect, useRef } from 'react';
import { useSeller } from '../context/SellerContext';
import { useTranslation } from '../context/LanguageContext';
import sellerService from '../services/sellerService';
import { playNotificationChime } from '../utils/audioAlert';

const DEFAULT_CATEGORIES = [
  'Grocery & General',
  'Supermarket',
  'Dairy & Bakery',
  'Clothing & Fashion',
  'Pharmacy & Health',
  'FMCG Wholesaler',
];

const DEFAULT_ENTITY_TYPES = [
  'Sole Proprietorship',
  'Partnership',
  'LLP',
  'Private Limited',
];

export default function SettingsPage() {
  const { profile, store, refreshSellerData, updateStoreSettings } = useSeller();
  const { t, language, setLanguage, languages } = useTranslation();

  // Dirty user edits layered over context/backend values (avoids cascading setState in effects)
  const [draft, setDraft] = useState({});
  const [loadedSettings, setLoadedSettings] = useState(null);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingCompliance, setSavingCompliance] = useState(false);
  const [savingOps, setSavingOps] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [paperSize, setPaperSize] = useState(() => {
    return localStorage.getItem('adab_pos_paper_size') || '58mm';
  });

  // Feedback banner
  const [feedback, setFeedback] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setFeedback({ message, type });
    toastTimerRef.current = setTimeout(() => setFeedback(null), 4000);
  };

  const setField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  // Load live settings from backend
  useEffect(() => {
    let active = true;
    async function loadSettings() {
      try {
        const res = await sellerService.getSettings();
        const data = res?.data || res;
        if (active && data) {
          setLoadedSettings(data);
          if (data.soundbox_enabled !== undefined) {
            localStorage.setItem('adab_sound_enabled', String(Boolean(data.soundbox_enabled)));
          }
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      }
    }
    loadSettings();
    return () => { active = false; };
  }, []);

  // Derived current values (draft overrides -> live backend settings -> context)
  const storeName = draft.store_name ?? store?.store_name ?? '';
  const phone = draft.phone ?? store?.phone ?? profile?.phone ?? '';
  const address = draft.address_line ?? store?.address_line ?? '';
  const city = draft.city ?? store?.city ?? '';
  const category = draft.category ?? store?.category ?? 'Grocery & General';

  const legalName = draft.legal_name ?? profile?.legal_name ?? profile?.full_name ?? '';
  const entityType = draft.entity_type ?? profile?.entity_type ?? '';
  const gstin = draft.gstin ?? profile?.gstin ?? store?.gstin ?? '';
  const pan = draft.pan ?? profile?.pan ?? '';

  const isOnline = draft.is_online ?? (
    loadedSettings?.is_online !== undefined
      ? Boolean(loadedSettings.is_online)
      : store?.is_online !== false
  );
  const openTime = draft.open_time ?? loadedSettings?.open_time ?? store?.open_time ?? '08:00';
  const closeTime = draft.close_time ?? loadedSettings?.close_time ?? store?.close_time ?? '22:00';
  const deliveryRadius = Number(
    draft.delivery_radius_km ?? loadedSettings?.delivery_radius_km ?? (Number(store?.delivery_radius_km) || 10)
  );
  const soundEnabled = draft.soundbox_enabled ?? (
    loadedSettings?.soundbox_enabled !== undefined
      ? Boolean(loadedSettings.soundbox_enabled)
      : localStorage.getItem('adab_sound_enabled') !== 'false'
  );

  const persistSettings = async (payload) => {
    if (typeof updateStoreSettings === 'function') {
      return await updateStoreSettings(payload);
    }
    return await sellerService.updateSettings(payload);
  };

  // Save Store Profile
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await sellerService.updateStore({
        store_name: storeName,
        phone,
        address_line: address,
        city,
        category,
      });
      if (refreshSellerData) {
        await refreshSellerData(true);
      }
      showToast(t('profileSavedSuccess', 'Store profile updated in database successfully!'));
    } catch (err) {
      console.error('Failed to update profile:', err);
      showToast(err.response?.data?.error || err.message || 'Failed to update store profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  // Save Business & Tax Compliance (Legal Entity)
  const handleSaveCompliance = async (e) => {
    e.preventDefault();
    setSavingCompliance(true);
    try {
      await sellerService.updateProfile({
        legal_name: legalName.trim(),
        entity_type: entityType,
        gstin: gstin.trim().toUpperCase(),
        pan: pan.trim().toUpperCase(),
      });
      if (refreshSellerData) {
        await refreshSellerData(true);
      }
      showToast(t('legalSavedSuccess', 'Business & legal compliance details updated successfully!'));
    } catch (err) {
      console.error('Failed to update legal details:', err);
      showToast(err.response?.data?.error || err.message || 'Failed to update legal details', 'error');
    } finally {
      setSavingCompliance(false);
    }
  };

  // Save Operations & Timings
  const handleSaveOperations = async (e) => {
    e.preventDefault();
    setSavingOps(true);
    try {
      const payload = {
        is_online: isOnline,
        open_time: openTime,
        close_time: closeTime,
        delivery_radius_km: Number(deliveryRadius),
      };
      await persistSettings(payload);
      setLoadedSettings((prev) => ({ ...(prev || {}), ...payload }));
      if (refreshSellerData) {
        await refreshSellerData(true);
      }
      showToast(t('operationsSavedSuccess', 'Store operational timings updated successfully!'));
    } catch (err) {
      console.error('Failed to update operations:', err);
      showToast(err.response?.data?.error || err.message || 'Failed to update operations', 'error');
    } finally {
      setSavingOps(false);
    }
  };

  // Save Hardware Preferences
  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    try {
      localStorage.setItem('adab_pos_paper_size', paperSize);
      localStorage.setItem('adab_sound_enabled', String(soundEnabled));

      await persistSettings({
        soundbox_enabled: soundEnabled,
      });
      setLoadedSettings((prev) => ({ ...(prev || {}), soundbox_enabled: soundEnabled }));
      showToast(t('preferencesSavedSuccess', 'Hardware and audio alert preferences updated!'));
    } catch (err) {
      console.error('Failed to update preferences:', err);
      showToast(err.response?.data?.error || err.message || 'Failed to update preferences', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSelectPaperSize = (size) => {
    setPaperSize(size);
    localStorage.setItem('adab_pos_paper_size', size);
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setField('soundbox_enabled', next);
    localStorage.setItem('adab_sound_enabled', String(next));
  };

  const handleTestSound = () => {
    playNotificationChime(true);
  };

  const categoryOptions = category && !DEFAULT_CATEGORIES.includes(category)
    ? [...DEFAULT_CATEGORIES, category]
    : DEFAULT_CATEGORIES;

  const entityOptions = entityType && !DEFAULT_ENTITY_TYPES.includes(entityType)
    ? [...DEFAULT_ENTITY_TYPES, entityType]
    : DEFAULT_ENTITY_TYPES;

  const kycStatus = (profile?.kyc_status || 'PENDING').toUpperCase();
  const isKycVerified = kycStatus === 'VERIFIED' || kycStatus === 'APPROVED';

  return (
    <section id="sec-settings" className="space-y-5 pb-10">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900 tracking-tight">
            {t('settingsTitle', 'Store Settings')}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {t('settingsSubtitle', 'Profile, business details, operational preferences, and POS hardware')}
          </p>
        </div>

        {/* Store Active Status Pill */}
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
            isOnline ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-gray-100 text-gray-600 border border-gray-200'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-gray-400'}`}></span>
            {isOnline ? 'Store Live & Accepting Orders' : 'Store Paused / Offline'}
          </span>
        </div>
      </div>

      {/* Global Feedback Banner */}
      {feedback && (
        <div className={`p-3.5 rounded-xl text-xs font-bold flex items-center gap-2 border animate-in fade-in duration-200 ${
          feedback.type === 'error'
            ? 'bg-rose-50 border-rose-200 text-rose-800'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <i className={`fa-solid ${feedback.type === 'error' ? 'fa-triangle-exclamation text-rose-500' : 'fa-circle-check text-emerald-500'}`}></i>
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-5">
        {/* CARD 1: Store Profile & Branding */}
        <form onSubmit={handleSaveProfile} className="card p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-sm font-bold">
              <i className="fa-solid fa-store"></i>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">{t('storeProfileHeading', 'Store Profile & Branding')}</h3>
              <p className="text-[11px] text-gray-400">Public customer storefront identity</p>
            </div>
          </div>

          <div>
            <label htmlFor="input-store-name" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
              {t('storeNameLabel', 'Store Name')}
            </label>
            <input
              id="input-store-name"
              type="text"
              required
              value={storeName}
              onChange={(e) => setField('store_name', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 bg-white"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="input-phone" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('phoneLabel', 'Contact Phone')}
              </label>
              <input
                id="input-phone"
                type="tel"
                value={phone}
                onChange={(e) => setField('phone', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 bg-white"
              />
            </div>

            <div>
              <label htmlFor="input-category" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('storeCategoryLabel', 'Store Category')}
              </label>
              <select
                id="input-category"
                value={category}
                onChange={(e) => setField('category', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white outline-none focus:border-indigo-600"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="input-address" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
              {t('addressLabel', 'Store Address')}
            </label>
            <textarea
              id="input-address"
              value={address}
              onChange={(e) => setField('address_line', e.target.value)}
              placeholder="Street address"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 bg-white"
              rows="2"
            />
          </div>

          <div>
            <label htmlFor="input-city" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
              {t('cityLabel', 'City')}
            </label>
            <input
              id="input-city"
              type="text"
              value={city}
              onChange={(e) => setField('city', e.target.value)}
              placeholder="City"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="btn-primary !bg-indigo-600 hover:!bg-indigo-700 !text-xs !py-2 px-4 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <i className="fa-solid fa-check"></i>
            {savingProfile ? t('savingText', 'Saving...') : t('saveProfileBtn', 'Save Store Profile')}
          </button>
        </form>

        {/* CARD 2: Business & Tax Compliance (Editable Legal Entity + Verified KYC Status) */}
        <form onSubmit={handleSaveCompliance} className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center text-sm font-bold">
                <i className="fa-solid fa-shield-halved"></i>
              </div>
              <div>
                <h3 className="font-bold text-gray-900 text-sm">{t('businessTaxHeading', 'Business & Tax Compliance')}</h3>
                <p className="text-[11px] text-gray-400">Government identity &amp; registered tax details</p>
              </div>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase flex items-center gap-1 ${
              isKycVerified
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}>
              <i className={`fa-solid ${isKycVerified ? 'fa-circle-check text-emerald-600' : 'fa-clock text-amber-500'}`}></i>
              {kycStatus}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="input-legal-name" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('legalNameLabel', 'Legal / Company Name')}
              </label>
              <input
                id="input-legal-name"
                type="text"
                required
                value={legalName}
                onChange={(e) => setField('legal_name', e.target.value)}
                placeholder="Registered legal name"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-white"
              />
            </div>

            <div>
              <label htmlFor="input-entity-type" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('entityTypeLabel', 'Entity Type')}
              </label>
              <select
                id="input-entity-type"
                value={entityType}
                onChange={(e) => setField('entity_type', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white outline-none focus:border-emerald-600"
              >
                <option value="">Select Entity Type</option>
                {entityOptions.map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="input-gstin" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('gstinLabel', 'GSTIN (Tax ID)')}
              </label>
              <input
                id="input-gstin"
                type="text"
                maxLength={15}
                value={gstin}
                onChange={(e) => setField('gstin', e.target.value.toUpperCase())}
                placeholder="e.g. 24AAAAA0000A1Z5"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono text-xs font-bold uppercase outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-white"
              />
            </div>

            <div>
              <label htmlFor="input-pan" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('panLabel', 'Permanent Account Number (PAN)')}
              </label>
              <input
                id="input-pan"
                type="text"
                maxLength={10}
                value={pan}
                onChange={(e) => setField('pan', e.target.value.toUpperCase())}
                placeholder="e.g. ABCDE1234F"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 font-mono text-xs font-bold uppercase outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
              Merchant Store UUID
            </label>
            <div className="px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 font-mono text-[11px] text-gray-500 truncate">
              {store?.id || 'Not assigned yet'}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingCompliance}
            className="btn-primary !bg-emerald-600 hover:!bg-emerald-700 !text-xs !py-2 px-4 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <i className="fa-solid fa-file-shield"></i>
            {savingCompliance ? t('savingText', 'Saving...') : t('saveLegalBtn', 'Save Legal & Tax Details')}
          </button>
        </form>

        {/* CARD 3: Store Operations & Hours */}
        <form onSubmit={handleSaveOperations} className="card p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-sm font-bold">
              <i className="fa-solid fa-clock"></i>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">{t('operationsHeading', 'Store Operations & Hours')}</h3>
              <p className="text-[11px] text-gray-400">Order receiving schedule and status</p>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl border border-gray-200 bg-gray-50">
            <div>
              <div className="text-xs font-bold text-gray-900">{t('storeOnlineStatus', 'Store Online Status')}</div>
              <div className="text-[11px] text-gray-500">{t('storeOnlineDesc', 'Toggle store visibility on the customer marketplace')}</div>
            </div>
            <button
              type="button"
              onClick={() => setField('is_online', !isOnline)}
              aria-label="Toggle store online status"
              className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                isOnline ? 'bg-emerald-600 justify-end' : 'bg-gray-300 justify-start'
              }`}
            >
              <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="input-open-time" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('openTimeLabel', 'Opening Time')}
              </label>
              <input
                id="input-open-time"
                type="time"
                value={openTime}
                onChange={(e) => setField('open_time', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label htmlFor="input-close-time" className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
                {t('closeTimeLabel', 'Closing Time')}
              </label>
              <input
                id="input-close-time"
                type="time"
                value={closeTime}
                onChange={(e) => setField('close_time', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label htmlFor="input-delivery-radius" className="text-[11px] font-bold text-gray-500 uppercase">
                {t('deliveryRadiusLabel', 'Delivery Radius (km)')}
              </label>
              <span className="text-xs font-extrabold text-indigo-700">{deliveryRadius} km</span>
            </div>
            <input
              id="input-delivery-radius"
              type="range"
              min="1"
              max="25"
              value={deliveryRadius}
              onChange={(e) => setField('delivery_radius_km', Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>

          <button
            type="submit"
            disabled={savingOps}
            className="btn-primary !bg-amber-600 hover:!bg-amber-700 !text-xs !py-2 px-4 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <i className="fa-solid fa-business-time"></i>
            {savingOps ? t('savingText', 'Saving...') : t('saveOperationsBtn', 'Save Operations & Hours')}
          </button>
        </form>

        {/* CARD 4: POS Thermal Printer & Hardware Preferences */}
        <div className="card p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center text-sm font-bold">
              <i className="fa-solid fa-print"></i>
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">{t('hardwareHeading', 'POS & Hardware Preferences')}</h3>
              <p className="text-[11px] text-gray-400">Thermal receipt printer and audio chime settings</p>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-gray-500 uppercase block mb-1">
              {t('paperRollWidth', 'Thermal Receipt Paper Width')}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectPaperSize('58mm')}
                className={`p-2.5 rounded-xl border text-xs font-bold text-left transition flex items-center justify-between ${
                  paperSize === '58mm'
                    ? 'bg-purple-50 border-purple-300 text-purple-900 ring-2 ring-purple-100'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div>
                  <div className="font-extrabold">{t('paper58mm', '58mm (2-inch Roll)')}</div>
                  <div className="text-[10px] text-gray-400">Standard portable POS</div>
                </div>
                {paperSize === '58mm' && <i className="fa-solid fa-circle-check text-purple-600"></i>}
              </button>

              <button
                type="button"
                onClick={() => handleSelectPaperSize('80mm')}
                className={`p-2.5 rounded-xl border text-xs font-bold text-left transition flex items-center justify-between ${
                  paperSize === '80mm'
                    ? 'bg-purple-50 border-purple-300 text-purple-900 ring-2 ring-purple-100'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div>
                  <div className="font-extrabold">{t('paper80mm', '80mm (3-inch Roll)')}</div>
                  <div className="text-[10px] text-gray-400">Wide desktop billing printer</div>
                </div>
                {paperSize === '80mm' && <i className="fa-solid fa-circle-check text-purple-600"></i>}
              </button>
            </div>
          </div>

          {/* Sound Alert Toggle with Test Button */}
          <div className="p-3 rounded-xl border border-gray-200 bg-gray-50 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-gray-900">{t('soundChimeLabel', 'Order Arrival Audio Chime')}</div>
                <div className="text-[11px] text-gray-500">{t('soundChimeDesc', 'Play a synthesized chime whenever a live order arrives')}</div>
              </div>
              <button
                type="button"
                onClick={handleToggleSound}
                aria-label="Toggle order arrival chime"
                className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                  soundEnabled ? 'bg-indigo-600 justify-end' : 'bg-gray-300 justify-start'
                }`}
              >
                <div className="w-4 h-4 bg-white rounded-full shadow-md"></div>
              </button>
            </div>

            <button
              type="button"
              onClick={handleTestSound}
              className="text-xs font-bold text-indigo-700 hover:text-indigo-900 flex items-center gap-1.5 cursor-pointer pt-1"
            >
              <i className="fa-solid fa-volume-high"></i>
              <span>{t('testChimeBtn', 'Test Sound')}</span>
            </button>
          </div>

          {/* Language Selector */}
          <div className="space-y-1.5 pt-1">
            <label className="text-[11px] font-bold text-gray-500 uppercase block">
              {t('appLanguage', 'Language Preference')}
            </label>
            <div className="flex gap-2">
              {languages.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  id={`settings-lang-${l.code}`}
                  onClick={() => setLanguage(l.code)}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer text-center ${
                    language === l.code
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  {l.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSavePreferences}
            disabled={savingPrefs}
            className="w-full btn-primary !bg-purple-600 hover:!bg-purple-700 !text-xs !py-2 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <i className="fa-solid fa-floppy-disk"></i>
            {savingPrefs ? t('savingText', 'Saving...') : t('savePreferencesBtn', 'Save Hardware & Notifications')}
          </button>
        </div>
      </div>
    </section>
  );
}
