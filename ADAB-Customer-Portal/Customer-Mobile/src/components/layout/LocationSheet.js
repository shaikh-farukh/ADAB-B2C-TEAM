import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Briefcase,
  CheckCircle2,
  Home,
  LogIn,
  MapPin,
  Plus,
  Store,
  X,
} from 'lucide-react-native';
import { DELIVERY_ETA } from '../../constants/branding';
import { useApp } from '../../context/AppContext';
import { CustomerAPI } from '../../services/api';
import { getOfflinePincodeHint, lookupPincode } from '../../utils/pincode';
import { COLORS, FONTS, RADII, SHADOWS } from '../../theme/tokens';

const QUICK_AREAS = [
  { label: 'Vasna / Sarkhej', city: 'Ahmedabad', state: 'Gujarat', pincode: '380007' },
  { label: 'Astodia Chakla', city: 'Ahmedabad', state: 'Gujarat', pincode: '380000' },
  { label: 'Sardar Market', city: 'Ahmedabad', state: 'Gujarat', pincode: '382424' },
  { label: 'HSR Layout', city: 'Bengaluru', state: 'Karnataka', pincode: '560102' },
  { label: 'Andheri West', city: 'Mumbai', state: 'Maharashtra', pincode: '400053' },
];

const ADDRESS_LABELS = ['Home', 'Work', 'Other'];

/**
 * Guest-Friendly Pincode & Saved Address Bottom Sheet
 * - Web parity with LocationModal (adab_guest_location) & AddressModal.
 * - Updates nearby stores & catalog directly from Customer-Backend PostgreSQL.
 */
export default function LocationSheet({
  visible,
  currentLocation,
  onClose,
  onSelectLocation,
  onNavigateLogin,
}) {
  const insets = useSafeAreaInsets();
  const {
    currentUser,
    selectedAddress,
    savedAddresses,
    loadingAddresses,
    refreshSavedAddresses,
    selectSavedAddress,
    saveNewAddress,
    storeCount,
  } = useApp();

  const [viewMode, setViewMode] = useState('main'); // 'main' | 'add_address'
  const [pincode, setPincode] = useState('');
  const [checking, setChecking] = useState(false);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [selectingId, setSelectingId] = useState(null);
  const [serviceabilityMap, setServiceabilityMap] = useState({});

  // Add Address Form State (for signed-in users)
  const [savingAddr, setSavingAddr] = useState(false);
  const [addrError, setAddrError] = useState('');
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    house_number: '',
    building_name: '',
    area_name: '',
    city: '',
    state: '',
    pincode: '',
    is_default: false,
  });

  useEffect(() => {
    if (!visible) return;
    setViewMode('main');
    setError('');
    setAddrError('');
    const existingPin = currentLocation?.pincode || '';
    setPincode(existingPin);
    setPreview(
      existingPin && currentLocation?.city
        ? {
            city: currentLocation.city,
            state: currentLocation.state || '',
            pincode: existingPin,
            isHint: false,
          }
        : null
    );
    if (currentUser?.id) {
      refreshSavedAddresses(currentUser);
    }
  }, [visible, currentLocation, currentUser, refreshSavedAddresses]);

  const handlePincodeChange = (raw) => {
    const clean = raw.replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    setError('');
    if (clean.length >= 3) {
      const hint = getOfflinePincodeHint(clean);
      setPreview(hint ? { ...hint, pincode: clean, isHint: true } : null);
    } else {
      setPreview(null);
    }
  };

  const applyLocationAndRefresh = async (loc) => {
    setChecking(true);
    setError('');
    try {
      if (onSelectLocation) {
        await onSelectLocation(loc);
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to update delivery location.');
    } finally {
      setChecking(false);
    }
  };

  const handleApplyPincode = async () => {
    if (pincode.length !== 6) {
      setError('Please enter a valid 6-digit Indian pincode.');
      return;
    }

    setChecking(true);
    setError('');
    try {
      const found = await lookupPincode(pincode);
      if (found?.city) {
        const next = { pincode, city: found.city, state: found.state || '' };
        setPreview(next);
        await applyLocationAndRefresh(next);
      } else {
        setError('Could not identify this pincode. Please check the digits.');
      }
    } catch {
      const hint = getOfflinePincodeHint(pincode);
      if (hint) {
        const next = { pincode, city: hint.city, state: hint.state || '' };
        setPreview(next);
        await applyLocationAndRefresh(next);
      } else {
        setError('Unable to check delivery availability right now.');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleQuickArea = async (area) => {
    setPincode(area.pincode);
    setPreview({
      city: area.city,
      state: area.state,
      pincode: area.pincode,
      isHint: false,
    });
    await applyLocationAndRefresh({
      pincode: area.pincode,
      city: area.city,
      state: area.state,
      area: area.label,
    });
  };

  const handlePickSavedAddress = async (addr) => {
    setSelectingId(addr.id);
    setError('');
    try {
      try {
        const svcRes = await CustomerAPI.checkAddressServiceability(addr.id);
        if (svcRes?.data) {
          setServiceabilityMap((prev) => ({ ...prev, [addr.id]: svcRes.data }));
        }
      } catch {
        // Serviceability pre-check is optional; selection still refreshes sellers
      }
      await selectSavedAddress(addr);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not select this address.');
    } finally {
      setSelectingId(null);
    }
  };

  const handleOpenAddAddress = () => {
    setAddrError('');
    setAddrForm({
      label: 'Home',
      recipient_name: currentUser?.name || currentUser?.full_name || '',
      phone: String(currentUser?.phone || '').replace(/\D/g, '').slice(-10),
      house_number: '',
      building_name: '',
      area_name: '',
      city: guestLocationCityFallback(),
      state: '',
      pincode: pincode || '',
      is_default: savedAddresses.length === 0,
    });
    setViewMode('add_address');
  };

  function guestLocationCityFallback() {
    return currentLocation?.city || '';
  }

  const handleAddrPinChange = async (raw) => {
    const clean = raw.replace(/\D/g, '').slice(0, 6);
    setAddrForm((prev) => ({ ...prev, pincode: clean }));
    setAddrError('');
    if (clean.length === 6) {
      const hint = getOfflinePincodeHint(clean);
      if (hint) {
        setAddrForm((prev) => ({
          ...prev,
          city: hint.city,
          state: hint.state,
        }));
      }
      const detected = await lookupPincode(clean);
      if (detected?.city) {
        setAddrForm((prev) => ({
          ...prev,
          city: detected.city,
          state: detected.state || prev.state,
        }));
      }
    }
  };

  const handleSaveNewAddress = async () => {
    const phoneDigits = addrForm.phone.replace(/\D/g, '');
    if (!addrForm.recipient_name.trim() || phoneDigits.length !== 10) {
      setAddrError('Enter contact name and a valid 10-digit mobile number.');
      return;
    }
    if (addrForm.pincode.length !== 6 || !addrForm.city.trim() || !addrForm.area_name.trim()) {
      setAddrError('Enter area/locality, city, and a 6-digit pincode.');
      return;
    }

    const compositeAddress = [
      addrForm.house_number ? `House/Flat ${addrForm.house_number.trim()}` : null,
      addrForm.building_name.trim() || null,
      addrForm.area_name.trim(),
    ]
      .filter(Boolean)
      .join(', ');

    setSavingAddr(true);
    setAddrError('');
    try {
      await saveNewAddress({
        label: addrForm.label,
        recipient_name: addrForm.recipient_name.trim(),
        phone: `+91 ${phoneDigits}`,
        house_number: addrForm.house_number.trim(),
        building_name: addrForm.building_name.trim(),
        area_name: addrForm.area_name.trim(),
        address_line: compositeAddress,
        address: compositeAddress,
        city: addrForm.city.trim(),
        state: addrForm.state.trim(),
        pincode: addrForm.pincode,
        is_default: addrForm.is_default,
      });
      onClose();
    } catch (err) {
      setAddrError(err.message || 'Could not save address.');
    } finally {
      setSavingAddr(false);
    }
  };

  const renderLabelIcon = (label, isSelected) => {
    const color = isSelected ? COLORS.brand[700] : COLORS.text.muted;
    if (String(label).toLowerCase() === 'work') {
      return <Briefcase size={15} color={color} />;
    }
    if (String(label).toLowerCase() === 'home') {
      return <Home size={15} color={color} />;
    }
    return <MapPin size={15} color={color} />;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 20) },
          ]}
        >
          <View style={styles.dragHandle} />

          <View style={styles.headerRow}>
            <Text style={styles.title}>
              {viewMode === 'add_address'
                ? 'Add delivery address'
                : 'Set delivery location'}
            </Text>
            <Pressable
              onPress={
                viewMode === 'add_address' ? () => setViewMode('main') : onClose
              }
              accessibilityRole="button"
              accessibilityLabel="Close location picker"
              style={styles.closeBtn}
            >
              <X size={18} color={COLORS.text.muted} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.bodyScroll}
          >
            {viewMode === 'add_address' ? (
              <View style={styles.formSection}>
                <View style={styles.labelChipRow}>
                  {ADDRESS_LABELS.map((lbl) => {
                    const active = addrForm.label === lbl;
                    return (
                      <Pressable
                        key={lbl}
                        onPress={() => setAddrForm((p) => ({ ...p, label: lbl }))}
                        style={[
                          styles.labelChip,
                          active && styles.labelChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.labelChipText,
                            active && styles.labelChipTextActive,
                          ]}
                        >
                          {lbl}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <TextInput
                  value={addrForm.recipient_name}
                  onChangeText={(v) =>
                    setAddrForm((p) => ({ ...p, recipient_name: v }))
                  }
                  placeholder="Recipient full name"
                  placeholderTextColor={COLORS.text.placeholder}
                  style={styles.formInput}
                />

                <TextInput
                  value={addrForm.phone}
                  onChangeText={(v) =>
                    setAddrForm((p) => ({
                      ...p,
                      phone: v.replace(/\D/g, '').slice(0, 10),
                    }))
                  }
                  keyboardType="phone-pad"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={COLORS.text.placeholder}
                  style={styles.formInput}
                />

                <View style={styles.twoCol}>
                  <TextInput
                    value={addrForm.pincode}
                    onChangeText={handleAddrPinChange}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="6-digit Pincode"
                    placeholderTextColor={COLORS.text.placeholder}
                    style={[styles.formInput, styles.halfInput]}
                  />
                  <TextInput
                    value={addrForm.city}
                    onChangeText={(v) => setAddrForm((p) => ({ ...p, city: v }))}
                    placeholder="City"
                    placeholderTextColor={COLORS.text.placeholder}
                    style={[styles.formInput, styles.halfInput]}
                  />
                </View>

                <View style={styles.twoCol}>
                  <TextInput
                    value={addrForm.house_number}
                    onChangeText={(v) =>
                      setAddrForm((p) => ({ ...p, house_number: v }))
                    }
                    placeholder="Flat / House No."
                    placeholderTextColor={COLORS.text.placeholder}
                    style={[styles.formInput, styles.halfInput]}
                  />
                  <TextInput
                    value={addrForm.building_name}
                    onChangeText={(v) =>
                      setAddrForm((p) => ({ ...p, building_name: v }))
                    }
                    placeholder="Building / Society"
                    placeholderTextColor={COLORS.text.placeholder}
                    style={[styles.formInput, styles.halfInput]}
                  />
                </View>

                <TextInput
                  value={addrForm.area_name}
                  onChangeText={(v) =>
                    setAddrForm((p) => ({ ...p, area_name: v }))
                  }
                  placeholder="Area / Street / Landmark"
                  placeholderTextColor={COLORS.text.placeholder}
                  style={styles.formInput}
                />

                {addrError ? (
                  <Text style={styles.errorText}>{addrError}</Text>
                ) : null}

                <Pressable
                  onPress={handleSaveNewAddress}
                  disabled={savingAddr}
                  style={({ pressed }) => [
                    styles.saveAddressBtn,
                    savingAddr && styles.applyBtnDisabled,
                    pressed && styles.pressed,
                  ]}
                >
                  {savingAddr ? (
                    <ActivityIndicator size="small" color={COLORS.text.inverse} />
                  ) : (
                    <Text style={styles.saveAddressBtnText}>
                      Save & Deliver Here
                    </Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={styles.subtitle}>
                  {currentUser
                    ? `Choose a saved address or enter a pincode to refresh nearby kirana shops (${DELIVERY_ETA}).`
                    : `Enter your pincode or pick a neighbourhood area to check stores & delivery (${DELIVERY_ETA}). No login required.`}
                </Text>

                {/* Saved Addresses Section when Signed In */}
                {currentUser ? (
                  <View style={styles.savedSection}>
                    <View style={styles.sectionHeaderRow}>
                      <Text style={styles.sectionLabel}>SAVED ADDRESSES</Text>
                      <Pressable
                        onPress={handleOpenAddAddress}
                        style={styles.addBtn}
                      >
                        <Plus size={14} color={COLORS.brand[700]} />
                        <Text style={styles.addBtnText}>Add New</Text>
                      </Pressable>
                    </View>

                    {loadingAddresses ? (
                      <View style={styles.loadingBox}>
                        <ActivityIndicator size="small" color={COLORS.brand[700]} />
                        <Text style={styles.loadingText}>
                          Loading your saved addresses...
                        </Text>
                      </View>
                    ) : savedAddresses.length === 0 ? (
                      <View style={styles.emptySavedBox}>
                        <Text style={styles.emptySavedText}>
                          No saved addresses yet. Add one or use a pincode below.
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.addressList}>
                        {savedAddresses.map((addr) => {
                          const isSelected = selectedAddress?.id === addr.id;
                          const isPicking = selectingId === addr.id;
                          const svc = serviceabilityMap[addr.id];
                          const line =
                            addr.address_line ||
                            addr.address ||
                            [addr.house_number, addr.building_name, addr.area_name]
                              .filter(Boolean)
                              .join(', ');

                          return (
                            <Pressable
                              key={addr.id}
                              onPress={() => handlePickSavedAddress(addr)}
                              style={({ pressed }) => [
                                styles.addressCard,
                                isSelected && styles.addressCardSelected,
                                pressed && styles.pressed,
                              ]}
                            >
                              <View style={styles.addressTopRow}>
                                <View style={styles.addressLabelRow}>
                                  {renderLabelIcon(addr.label || addr.type, isSelected)}
                                  <Text style={styles.addressLabel}>
                                    {addr.label || addr.type || 'Home'}
                                  </Text>
                                  {addr.is_default ? (
                                    <View style={styles.defaultBadge}>
                                      <Text style={styles.defaultBadgeText}>
                                        Default
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>
                                {isPicking ? (
                                  <ActivityIndicator
                                    size="small"
                                    color={COLORS.brand[700]}
                                  />
                                ) : isSelected ? (
                                  <CheckCircle2
                                    size={16}
                                    color={COLORS.brand[700]}
                                  />
                                ) : null}
                              </View>
                              <Text style={styles.addressLine} numberOfLines={2}>
                                {line}
                              </Text>
                              <Text style={styles.addressCity}>
                                {[addr.city, addr.state, addr.pincode || addr.zip]
                                  .filter(Boolean)
                                  .join(', ')}
                                {svc?.serviceable === false
                                  ? ' · Outside store zone'
                                  : ''}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>
                ) : null}

                {/* Pincode Input (Guest-first, also available to signed-in users) */}
                <Text style={styles.inputLabel}>
                  {currentUser ? 'Or check another 6-digit pincode' : '6-digit Pincode'}
                </Text>
                <View style={styles.inputRow}>
                  <View style={styles.inputBox}>
                    <MapPin size={16} color={COLORS.accent[500]} />
                    <TextInput
                      value={pincode}
                      onChangeText={handlePincodeChange}
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="e.g. 380007"
                      placeholderTextColor={COLORS.text.placeholder}
                      style={styles.input}
                      returnKeyType="done"
                      onSubmitEditing={handleApplyPincode}
                    />
                  </View>

                  <Pressable
                    onPress={handleApplyPincode}
                    disabled={checking || pincode.length !== 6}
                    style={({ pressed }) => [
                      styles.applyBtn,
                      (checking || pincode.length !== 6) &&
                        styles.applyBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {checking ? (
                      <ActivityIndicator
                        size="small"
                        color={COLORS.text.inverse}
                      />
                    ) : (
                      <Text style={styles.applyBtnText}>Apply</Text>
                    )}
                  </Pressable>
                </View>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                {preview?.city ? (
                  <View style={styles.previewBox}>
                    <CheckCircle2 size={16} color={COLORS.brand[700]} />
                    <Text style={styles.previewText}>
                      <Text style={styles.previewBold}>{preview.city}</Text>
                      {preview.state ? `, ${preview.state}` : ''}
                      {preview.pincode ? ` (${preview.pincode})` : ''}
                      {preview.isHint
                        ? ' · Tap Apply to refresh stores'
                        : ` · Delivery in ${DELIVERY_ETA}`}
                    </Text>
                  </View>
                ) : null}

                {/* Quick Area / Neighbourhood Picks */}
                <View style={styles.quickAreaSection}>
                  <View style={styles.quickHeader}>
                    <Store size={13} color={COLORS.brand[700]} />
                    <Text style={styles.quickTitle}>
                      QUICK PICK AREAS
                      {typeof storeCount === 'number'
                        ? ` · ${storeCount} SHOPS ACTIVE`
                        : ''}
                    </Text>
                  </View>
                  <View style={styles.quickChips}>
                    {QUICK_AREAS.map((area) => {
                      const active =
                        (currentLocation?.pincode || '') === area.pincode;
                      return (
                        <Pressable
                          key={area.pincode}
                          onPress={() => handleQuickArea(area)}
                          disabled={checking}
                          style={({ pressed }) => [
                            styles.areaChip,
                            active && styles.areaChipActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.areaChipText,
                              active && styles.areaChipTextActive,
                            ]}
                          >
                            {area.label} ({area.pincode})
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Guest -> Sign In Footer Link */}
                {!currentUser ? (
                  <View style={styles.footerDivider}>
                    <Pressable
                      onPress={() => {
                        onClose();
                        if (onNavigateLogin) onNavigateLogin();
                      }}
                      style={styles.loginRedirectBtn}
                    >
                      <LogIn size={15} color={COLORS.brand[700]} />
                      <Text style={styles.loginRedirectText}>
                        Have an account? Sign in to use saved addresses
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.glass.backdrop,
  },
  sheet: {
    backgroundColor: COLORS.surface.card,
    borderTopLeftRadius: RADII.sheetTop,
    borderTopRightRadius: RADII.sheetTop,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '88%',
    ...SHADOWS.sheet,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.border.strong,
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexGrow: 0,
  },
  subtitle: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.text.muted,
    lineHeight: 19,
    marginBottom: 14,
  },
  savedSection: {
    marginBottom: 16,
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 11,
    color: COLORS.text.subtle,
    letterSpacing: 0.5,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.brand[50],
  },
  addBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  loadingText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  emptySavedBox: {
    padding: 12,
    borderRadius: RADII.control,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
  },
  emptySavedText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  addressList: {
    gap: 8,
  },
  addressCard: {
    padding: 12,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.card,
    gap: 3,
  },
  addressCardSelected: {
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.brand[50],
  },
  addressTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addressLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  defaultBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.badge,
    backgroundColor: COLORS.brand[100],
  },
  defaultBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[800],
  },
  addressLine: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  addressCity: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.text.subtle,
  },
  inputLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
    marginBottom: 6,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inputBox: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.card,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.semibold,
    fontSize: 14,
    color: COLORS.text.main,
    letterSpacing: 0.8,
  },
  applyBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnDisabled: {
    opacity: 0.5,
  },
  applyBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  pressed: {
    opacity: 0.9,
  },
  errorText: {
    marginTop: 8,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  previewBox: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
  },
  previewText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.brand[900],
  },
  previewBold: {
    fontFamily: FONTS.bold,
  },
  quickAreaSection: {
    marginTop: 16,
    gap: 8,
  },
  quickHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 10,
    color: COLORS.text.subtle,
    letterSpacing: 0.6,
  },
  quickChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  areaChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
    justifyContent: 'center',
  },
  areaChipActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  areaChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  areaChipTextActive: {
    color: COLORS.text.inverse,
  },
  footerDivider: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.surface.subtle,
  },
  loginRedirectBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  loginRedirectText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  formSection: {
    gap: 10,
    paddingTop: 4,
  },
  labelChipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  labelChip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    backgroundColor: COLORS.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelChipActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  labelChipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  labelChipTextActive: {
    color: COLORS.text.inverse,
  },
  formInput: {
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.main,
    backgroundColor: COLORS.surface.card,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  halfInput: {
    flex: 1,
  },
  saveAddressBtn: {
    marginTop: 4,
    minHeight: 44,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveAddressBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
});
