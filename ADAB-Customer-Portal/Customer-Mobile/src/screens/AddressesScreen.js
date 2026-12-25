import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Briefcase,
  CheckCircle2,
  Edit3,
  Home,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react-native';
import GuestAuthGate from '../components/GuestAuthGate';
import { useApp } from '../context/AppContext';
import { CustomerAPI } from '../services/api';
import { COLORS, FONTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';
import { getOfflinePincodeHint, lookupPincode } from '../utils/pincode';

const LABELS = ['Home', 'Work', 'Other'];

/**
 * Step 14: Delivery Address Selector & Manager (AddressesModal / Account addresses parity)
 */
export default function AddressesScreen({ navigation, route }) {
  const {
    currentUser,
    selectedAddress,
    savedAddresses,
    loadingAddresses,
    refreshSavedAddresses,
    selectSavedAddress,
    saveNewAddress,
    showToast,
  } = useApp();

  const returnTo = route?.params?.returnTo || null;

  const [mode, setMode] = useState('list'); // 'list' | 'add' | 'edit'
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    house_number: '',
    building_name: '',
    area_name: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    is_default: false,
  });

  useEffect(() => {
    if (currentUser?.id) {
      refreshSavedAddresses(currentUser);
    }
  }, [currentUser, refreshSavedAddresses]);

  if (!currentUser) {
    return (
      <GuestAuthGate
        title="Sign in to manage addresses"
        subtitle="Save Home, Work, and neighbourhood delivery addresses for 14–45 min checkout."
        onLogin={() => navigation.navigate('Login')}
        onSignUp={() => navigation.navigate('Login', { mode: 'register' })}
        onContinueBrowsing={() => navigation.navigate('Home')}
      />
    );
  }

  const openAddForm = () => {
    setError('');
    setEditingId(null);
    setForm({
      label: 'Home',
      recipient_name: currentUser?.name || currentUser?.full_name || '',
      phone: String(currentUser?.phone || '').replace(/\D/g, '').slice(-10),
      house_number: '',
      building_name: '',
      area_name: '',
      landmark: '',
      city: '',
      state: '',
      pincode: '',
      is_default: savedAddresses.length === 0,
    });
    setMode('add');
  };

  const openEditForm = (addr) => {
    setError('');
    setEditingId(addr.id);
    setForm({
      label: addr.label || addr.type || 'Home',
      recipient_name: addr.recipient_name || addr.full_name || '',
      phone: String(addr.phone || '').replace(/\D/g, '').slice(-10),
      house_number: addr.house_number || '',
      building_name: addr.building_name || '',
      area_name: addr.area_name || addr.address_line || '',
      landmark: addr.landmark || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || addr.zip || '',
      is_default: Boolean(addr.is_default),
    });
    setMode('edit');
  };

  const handlePinChange = async (raw) => {
    const clean = raw.replace(/\D/g, '').slice(0, 6);
    setForm((p) => ({ ...p, pincode: clean }));
    if (clean.length === 6) {
      const hint = getOfflinePincodeHint(clean);
      if (hint) {
        setForm((p) => ({ ...p, city: hint.city, state: hint.state }));
      }
      const detected = await lookupPincode(clean);
      if (detected?.city) {
        setForm((p) => ({
          ...p,
          city: detected.city,
          state: detected.state || p.state,
        }));
      }
    }
  };

  const handleSave = async () => {
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (!form.recipient_name.trim() || phoneDigits.length !== 10) {
      setError('Enter contact name and a valid 10-digit mobile number.');
      return;
    }
    if (!form.area_name.trim() || form.pincode.length !== 6 || !form.city.trim()) {
      setError('Enter area/locality, city, and 6-digit pincode.');
      return;
    }

    const composite = [
      form.house_number.trim() ? `House/Flat ${form.house_number.trim()}` : null,
      form.building_name.trim() || null,
      form.area_name.trim(),
    ]
      .filter(Boolean)
      .join(', ');

    const payload = {
      ...form,
      recipient_name: form.recipient_name.trim(),
      phone: `+91 ${phoneDigits}`,
      address_line: composite,
      address: composite,
    };

    setSaving(true);
    setError('');
    try {
      if (mode === 'edit' && editingId) {
        const res = await CustomerAPI.updateAddress(editingId, payload);
        await refreshSavedAddresses(currentUser);
        if (res?.data) await selectSavedAddress(res.data);
        showToast('Address updated');
      } else {
        await saveNewAddress(payload);
      }
      setMode('list');
      if (returnTo) navigation.navigate(returnTo);
    } catch (err) {
      setError(err.message || 'Could not save address.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addrId) => {
    try {
      await CustomerAPI.deleteAddress(addrId);
      await refreshSavedAddresses(currentUser);
      showToast('Address deleted');
    } catch (err) {
      showToast(err.message || 'Could not delete address');
    }
  };

  const handleSelect = async (addr) => {
    await selectSavedAddress(addr);
    if (returnTo) {
      navigation.navigate(returnTo);
    }
  };

  if (mode === 'add' || mode === 'edit') {
    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>
            {mode === 'edit' ? 'Edit Delivery Address' : 'Add Delivery Address'}
          </Text>

          <View style={styles.chipRow}>
            {LABELS.map((lbl) => {
              const active = form.label === lbl;
              return (
                <Pressable
                  key={lbl}
                  onPress={() => setForm((p) => ({ ...p, label: lbl }))}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {lbl}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={form.recipient_name}
            onChangeText={(v) => setForm((p) => ({ ...p, recipient_name: v }))}
            placeholder="Recipient full name"
            placeholderTextColor={COLORS.text.placeholder}
            style={styles.input}
          />
          <TextInput
            value={form.phone}
            onChangeText={(v) =>
              setForm((p) => ({ ...p, phone: v.replace(/\D/g, '').slice(0, 10) }))
            }
            keyboardType="phone-pad"
            maxLength={10}
            placeholder="10-digit mobile number"
            placeholderTextColor={COLORS.text.placeholder}
            style={styles.input}
          />

          <View style={styles.twoCol}>
            <TextInput
              value={form.pincode}
              onChangeText={handlePinChange}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="6-digit Pincode"
              placeholderTextColor={COLORS.text.placeholder}
              style={[styles.input, styles.half]}
            />
            <TextInput
              value={form.city}
              onChangeText={(v) => setForm((p) => ({ ...p, city: v }))}
              placeholder="City"
              placeholderTextColor={COLORS.text.placeholder}
              style={[styles.input, styles.half]}
            />
          </View>

          <View style={styles.twoCol}>
            <TextInput
              value={form.house_number}
              onChangeText={(v) => setForm((p) => ({ ...p, house_number: v }))}
              placeholder="Flat / House No."
              placeholderTextColor={COLORS.text.placeholder}
              style={[styles.input, styles.half]}
            />
            <TextInput
              value={form.building_name}
              onChangeText={(v) => setForm((p) => ({ ...p, building_name: v }))}
              placeholder="Building / Society"
              placeholderTextColor={COLORS.text.placeholder}
              style={[styles.input, styles.half]}
            />
          </View>

          <TextInput
            value={form.area_name}
            onChangeText={(v) => setForm((p) => ({ ...p, area_name: v }))}
            placeholder="Area / Street / Locality"
            placeholderTextColor={COLORS.text.placeholder}
            style={styles.input}
          />
          <TextInput
            value={form.landmark}
            onChangeText={(v) => setForm((p) => ({ ...p, landmark: v }))}
            placeholder="Landmark (optional)"
            placeholderTextColor={COLORS.text.placeholder}
            style={styles.input}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable
            onPress={handleSave}
            disabled={saving}
            style={styles.primaryBtn}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.text.inverse} />
            ) : (
              <Text style={styles.primaryBtnText}>Save &amp; Deliver Here</Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => setMode('list')}
            style={styles.cancelBtn}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      <Pressable onPress={openAddForm} style={styles.addCard}>
        <Plus size={18} color={COLORS.brand[700]} />
        <Text style={styles.addCardText}>Add a New Delivery Address</Text>
      </Pressable>

      {loadingAddresses ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.brand[700]} />
        </View>
      ) : savedAddresses.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.emptyTitle}>No saved addresses yet</Text>
          <Text style={styles.mutedText}>
            Add your Home or Work address to speed up checkout.
          </Text>
        </View>
      ) : (
        savedAddresses.map((addr) => {
          const isSelected = selectedAddress?.id === addr.id;
          const lbl = addr.label || addr.type || 'Home';
          const line =
            addr.address_line ||
            addr.address ||
            [addr.house_number, addr.building_name, addr.area_name]
              .filter(Boolean)
              .join(', ');

          return (
            <Pressable
              key={addr.id}
              onPress={() => handleSelect(addr)}
              style={[
                styles.addrCard,
                isSelected && styles.addrCardSelected,
              ]}
            >
              <View style={styles.addrTop}>
                <View style={styles.addrLabelRow}>
                  {lbl.toLowerCase() === 'work' ? (
                    <Briefcase size={15} color={COLORS.brand[700]} />
                  ) : lbl.toLowerCase() === 'home' ? (
                    <Home size={15} color={COLORS.brand[700]} />
                  ) : (
                    <MapPin size={15} color={COLORS.brand[700]} />
                  )}
                  <Text style={styles.addrLabel}>{lbl}</Text>
                  {addr.is_default ? (
                    <View style={styles.defPill}>
                      <Text style={styles.defPillText}>Default</Text>
                    </View>
                  ) : null}
                </View>

                {isSelected ? (
                  <CheckCircle2 size={18} color={COLORS.brand[700]} />
                ) : null}
              </View>

              <Text style={styles.addrName}>
                {addr.recipient_name || addr.full_name} · {addr.phone}
              </Text>
              <Text style={styles.addrLine}>{line}</Text>
              <Text style={styles.addrCity}>
                {[addr.city, addr.state, addr.pincode || addr.zip]
                  .filter(Boolean)
                  .join(', ')}
              </Text>

              <View style={styles.addrActions}>
                <Pressable
                  onPress={() => openEditForm(addr)}
                  style={styles.iconAction}
                >
                  <Edit3 size={14} color={COLORS.brand[700]} />
                  <Text style={styles.editText}>Edit</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleDelete(addr.id)}
                  style={styles.iconAction}
                >
                  <Trash2 size={14} color={COLORS.semantic.danger} />
                  <Text style={styles.delText}>Delete</Text>
                </Pressable>
              </View>
            </Pressable>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
  },
  container: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 12,
    paddingBottom: 90,
    gap: 12,
  },
  addCard: {
    minHeight: 48,
    borderRadius: RADII.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.brand[50],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addCardText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.brand[700],
  },
  centerBox: {
    padding: 32,
    alignItems: 'center',
  },
  card: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 16,
    gap: 10,
    ...SHADOWS.card,
  },
  title: {
    fontFamily: FONTS.extrabold,
    fontSize: 18,
    color: COLORS.text.main,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: COLORS.brand[700],
    borderColor: COLORS.brand[700],
  },
  chipText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  chipTextActive: {
    color: COLORS.text.inverse,
  },
  input: {
    minHeight: 44,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    paddingHorizontal: 12,
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.main,
  },
  twoCol: {
    flexDirection: 'row',
    gap: 8,
  },
  half: {
    flex: 1,
  },
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: RADII.control,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.text.inverse,
  },
  cancelBtn: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.subtle,
  },
  emptyTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
  },
  mutedText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
  },
  addrCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    gap: 4,
    ...SHADOWS.card,
  },
  addrCardSelected: {
    borderColor: COLORS.brand[700],
    backgroundColor: COLORS.brand[50],
  },
  addrTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addrLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addrLabel: {
    fontFamily: FONTS.extrabold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  defPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.badge,
    backgroundColor: COLORS.brand[100],
  },
  defPillText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[800],
  },
  addrName: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
    marginTop: 2,
  },
  addrLine: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  addrCity: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.subtle,
  },
  addrActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.surface.subtle,
  },
  iconAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  delText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.semantic.danger,
  },
});
