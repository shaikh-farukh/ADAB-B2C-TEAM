import { useState } from 'react';
import { MapPin, CheckCircle2, Loader2, Navigation, LogIn } from 'lucide-react';
import { getOfflinePincodeHint, lookupPincode } from '../../utils/pincode';
import { DELIVERY_ETA } from '../../constants/branding';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

function LocationModalBody({
  currentLocation,
  isLoggedIn,
  onClose,
  onSelectGuestLocation,
  onOpenSavedAddresses,
  onLoginRedirect,
}) {
  const [pincode, setPincode] = useState(currentLocation?.pincode || '');
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(
    currentLocation?.pincode
      ? { city: currentLocation.city, state: currentLocation.state, pincode: currentLocation.pincode }
      : null
  );
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    setError('');
    if (clean.length >= 3) {
      const hint = getOfflinePincodeHint(clean);
      setResult(hint ? { ...hint, pincode: clean, isHint: true } : null);
    } else {
      setResult(null);
    }
  };

  const handleCheck = async (e) => {
    e.preventDefault();
    if (pincode.length !== 6) {
      setError('Please enter a valid 6-digit Indian pincode.');
      return;
    }

    setChecking(true);
    setError('');
    try {
      const found = await lookupPincode(pincode);
      if (found && found.city) {
        const next = { pincode, city: found.city, state: found.state || '' };
        setResult(next);
        if (onSelectGuestLocation) onSelectGuestLocation(next);
        onClose();
      } else {
        setError('Could not identify this pincode. Please check the digits and try again.');
      }
    } catch {
      const hint = getOfflinePincodeHint(pincode);
      if (hint) {
        const next = { pincode, city: hint.city, state: hint.state || '' };
        setResult(next);
        if (onSelectGuestLocation) onSelectGuestLocation(next);
        onClose();
      } else {
        setError('Unable to check delivery availability right now. Please try again.');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 leading-relaxed">
        Enter your pincode to check nearby kirana stores and delivery availability ({DELIVERY_ETA}). No login required.
      </p>

      <form onSubmit={handleCheck} className="space-y-3">
        <div>
          <label htmlFor="guest-pincode-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
            6-digit Pincode
          </label>
          <div className="flex gap-2">
            <div className="flex-1 flex items-center gap-2 min-h-[44px] px-3 rounded-xl border border-slate-200 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-100 bg-white">
              <MapPin className="w-4 h-4 text-accent-500 shrink-0" aria-hidden="true" />
              <input
                id="guest-pincode-input"
                name="pincode"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={6}
                value={pincode}
                onChange={handleChange}
                placeholder="e.g. 380009"
                className="w-full text-sm font-semibold tracking-wider text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
              />
            </div>
            <Button type="submit" variant="primary" disabled={checking || pincode.length !== 6}>
              {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Apply'}
            </Button>
          </div>
        </div>

        {error && (
          <p className="text-xs font-medium text-danger" role="alert">
            {error}
          </p>
        )}

        {result && result.city && (
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-brand-50 border border-brand-200 text-xs text-brand-900">
            <CheckCircle2 className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <span className="font-bold">{result.city}</span>
              {result.state ? `, ${result.state}` : ''}
              {result.pincode ? ` (${result.pincode})` : ''}
              {result.isHint ? ' · Tap Apply to confirm' : ` · Delivery in ${DELIVERY_ETA}`}
            </div>
          </div>
        )}
      </form>

      <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
        {isLoggedIn ? (
          <Button
            variant="outline"
            fullWidth
            onClick={() => {
              onClose();
              if (onOpenSavedAddresses) onOpenSavedAddresses();
            }}
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            Manage saved addresses
          </Button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onLoginRedirect) onLoginRedirect();
            }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] text-xs font-semibold text-brand-700 hover:text-brand-800 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            Have an account? Sign in to use saved addresses
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Guest-friendly pincode-first location selector.
 * Works WITHOUT login using existing src/utils/pincode.js helpers.
 * Logged-in users can also jump to their full saved AddressModal.
 */
export default function LocationModal({
  isOpen,
  onClose,
  currentLocation,
  isLoggedIn = false,
  onSelectGuestLocation,
  onOpenSavedAddresses,
  onLoginRedirect,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Set delivery location"
      maxWidth="max-w-md"
    >
      {isOpen && (
        <LocationModalBody
          key={currentLocation?.pincode || 'empty'}
          currentLocation={currentLocation}
          isLoggedIn={isLoggedIn}
          onClose={onClose}
          onSelectGuestLocation={onSelectGuestLocation}
          onOpenSavedAddresses={onOpenSavedAddresses}
          onLoginRedirect={onLoginRedirect}
        />
      )}
    </Modal>
  );
}
