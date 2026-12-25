import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  ChevronRight,
  CreditCard,
  Headphones,
  Heart,
  Info,
  LogOut,
  MapPin,
  Plus,
  Receipt,
  ShieldCheck,
  Star,
  Trash2,
  Wallet,
} from 'lucide-react-native';
import GuestAuthGate from '../components/GuestAuthGate';
import { RETURN_WINDOW_FRESH, RETURN_WINDOW_STANDARD, formatPrice } from '../constants/branding';
import { useApp } from '../context/AppContext';
import {
  CustomerAPI,
  ReturnAPI,
  RewardAPI,
  SupportAPI,
} from '../services/api';
import { COLORS, FONTS, GRADIENTS, LAYOUT, RADII, SHADOWS } from '../theme/tokens';

function getTierLabel(tier) {
  const clean = String(tier || 'BRONZE').trim();
  const formatted =
    clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
  return `${formatted} Member`;
}

function SubSectionHeader({ title }) {
  return (
    <View style={styles.subHeaderRow}>
      <Text style={styles.subTitle} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

/**
 * Step 21+: Account Hub, Rewards, Wallet, Notifications, Payment Methods & Settings
 * 100% Parity with Stitch AccountRewards.html & Web AccountPage.jsx
 */
export default function AccountScreen({ navigation, route }) {
  const {
    currentUser,
    savedAddresses,
    ordersList,
    wishlist,
    points,
    setPoints,
    walletBalance,
    unreadNotifications,
    refreshNotifications,
    totalItemCount,
    updateCurrentUserState,
    logout,
    showToast,
  } = useApp();

  const [section, setSection] = useState(route?.params?.section || 'dashboard');
  const [refreshing, setRefreshing] = useState(false);

  // Live backend profile, rewards, wallet
  const [profile, setProfile] = useState(null);
  const [rewardsData, setRewardsData] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [walletInfo, setWalletInfo] = useState({ balance: Number(walletBalance || 0) });

  // Edit Profile state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Notifications & Preferences state
  const [notifications, setNotifications] = useState([]);
  const [notifPrefs, setNotifPrefs] = useState({
    order_updates_sms: true,
    order_updates_email: true,
    promotional_sms: false,
    soundbox_alerts: true,
  });

  // Payment methods
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [showAddPayForm, setShowAddPayForm] = useState(false);
  const [payType, setPayType] = useState('UPI');
  const [payProvider, setPayProvider] = useState('Google Pay / UPI');
  const [payRef, setPayRef] = useState('');
  const [savingPay, setSavingPay] = useState(false);

  // Returns & Support tickets
  const [returnsList, setReturnsList] = useState([]);
  const [ticketsList, setTicketsList] = useState([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');
  const [creatingTicket, setCreatingTicket] = useState(false);

  const [loadingSub, setLoadingSub] = useState(false);

  const openSection = useCallback(
    (next) => {
      setSection(next);
      navigation?.setParams?.({ section: next });
    },
    [navigation],
  );

  useEffect(() => {
    if (route?.params?.section) {
      setSection(route.params.section);
    }
  }, [route?.params?.section]);

  useEffect(() => {
    if (section === 'dashboard') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      openSection('dashboard');
      return true;
    });
    return () => sub.remove();
  }, [section, openSection]);

  const loadAccountDashboard = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      const [profRes, rewRes, walRes] = await Promise.all([
        CustomerAPI.getProfile().catch(() => null),
        RewardAPI.getRewardsSummary().catch(() => null),
        CustomerAPI.getWallet().catch(() => null),
      ]);
      if (profRes?.data) {
        setProfile(profRes.data);
        setEditName(profRes.data.name || profRes.data.full_name || '');
        setEditPhone(profRes.data.phone || '');
      }
      if (rewRes?.data) {
        setRewardsData(rewRes.data);
        if (typeof rewRes.data.points_balance === 'number') {
          setPoints(rewRes.data.points_balance);
        }
      }
      if (walRes?.data) {
        setWalletInfo(walRes.data);
      }
    } catch {
      // Silent fallback to AppContext values
    }
  }, [currentUser?.id, setPoints]);

  useEffect(() => {
    loadAccountDashboard();
  }, [loadAccountDashboard]);

  // Lazy-load secondary sections when opened
  useEffect(() => {
    if (!currentUser?.id || section === 'dashboard') return;
    let active = true;
    (async () => {
      setLoadingSub(true);
      try {
        if (section === 'points') {
          const res = await RewardAPI.getLedger().catch(() => null);
          const rows = res?.data?.entries || res?.data || [];
          if (active) setLedger(Array.isArray(rows) ? rows : []);
        } else if (section === 'notifications') {
          const res = await CustomerAPI.getNotifications().catch(() => null);
          if (active) setNotifications(Array.isArray(res?.data) ? res.data : []);
        } else if (section === 'preferences') {
          const res = await CustomerAPI.getNotificationPreferences().catch(() => null);
          if (active && res?.data) setNotifPrefs(res.data);
        } else if (section === 'payments') {
          const res = await CustomerAPI.getPaymentMethods().catch(() => null);
          if (active) setPaymentMethods(Array.isArray(res?.data) ? res.data : []);
        } else if (section === 'returns') {
          const res = await ReturnAPI.getReturns().catch(() => null);
          if (active) setReturnsList(Array.isArray(res?.data) ? res.data : []);
        } else if (section === 'support') {
          const res = await SupportAPI.getTickets().catch(() => null);
          if (active) setTicketsList(Array.isArray(res?.data) ? res.data : []);
        }
      } finally {
        if (active) setLoadingSub(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [currentUser?.id, section]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadAccountDashboard(), refreshNotifications()]);
    setRefreshing(false);
  };

  if (!currentUser?.id) {
    return (
      <GuestAuthGate
        title="Sign in to view your ADAB Account"
        subtitle="Manage your profile, Reward Points, ADAB Wallet, saved addresses, and support tickets."
        features={[
          'Earn & redeem Reward Points (1 pt = ₹1)',
          'Sync saved addresses & payment methods across devices',
          'Track returns (24h fresh / 7d packaged) & live orders',
        ]}
        onLogin={() =>
          navigation.navigate('Login', { mode: 'login', redirectTo: 'Account' })
        }
        onSignUp={() =>
          navigation.navigate('Login', { mode: 'register', redirectTo: 'Account' })
        }
        onContinueBrowsing={() => navigation.navigate('Home')}
      />
    );
  }

  const displayName =
    profile?.name ||
    profile?.full_name ||
    currentUser?.full_name ||
    currentUser?.name ||
    'ADAB Customer';
  const displayPhone = profile?.phone || currentUser?.phone || currentUser?.email || '';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const avatarUrl = profile?.profile_picture_url || currentUser?.avatar_url || null;

  const livePoints = Number(
    rewardsData?.points_balance ?? profile?.points ?? points ?? 0
  );
  const liveTier = rewardsData?.tier || profile?.loyalty_tier || currentUser?.loyalty_tier || 'BRONZE';
  const liveWallet = Number(walletInfo?.balance ?? profile?.wallet_balance ?? walletBalance ?? 0);

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      showToast('Name cannot be empty');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await CustomerAPI.updateProfile({
        name: editName.trim(),
        phone: editPhone.trim() || undefined,
      });
      const updated = res?.data || { name: editName.trim(), phone: editPhone.trim() };
      setProfile((prev) => ({ ...(prev || {}), ...updated }));
      if (updateCurrentUserState) {
        await updateCurrentUserState({
          name: editName.trim(),
          full_name: editName.trim(),
          phone: editPhone.trim() || currentUser.phone,
        });
      }
      showToast('Profile updated');
      openSection('dashboard');
    } catch (err) {
      showToast(err?.message || 'Could not update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTogglePref = async (key, val) => {
    const next = { ...notifPrefs, [key]: val };
    setNotifPrefs(next);
    try {
      await CustomerAPI.updateNotificationPreferences({ [key]: val });
      showToast('Preferences saved');
    } catch {
      setNotifPrefs(notifPrefs);
      showToast('Could not update preferences');
    }
  };

  const handleAddPayment = async () => {
    if (!payRef.trim()) {
      showToast(payType === 'UPI' ? 'Enter UPI ID' : 'Enter last 4 digits');
      return;
    }
    setSavingPay(true);
    try {
      await CustomerAPI.addPaymentMethod({
        method_type: payType,
        provider: payProvider.trim() || (payType === 'UPI' ? 'UPI' : 'Bank Card'),
        token_reference: payType === 'UPI' ? payRef.trim() : undefined,
        last4: payType === 'CARD' ? payRef.replace(/\D/g, '').slice(-4) : undefined,
        is_default: paymentMethods.length === 0,
      });
      const res = await CustomerAPI.getPaymentMethods();
      setPaymentMethods(Array.isArray(res?.data) ? res.data : []);
      setShowAddPayForm(false);
      setPayRef('');
      showToast('Payment method saved');
    } catch (err) {
      showToast(err?.message || 'Could not add payment method');
    } finally {
      setSavingPay(false);
    }
  };

  const handleDeletePayment = async (id) => {
    try {
      await CustomerAPI.deletePaymentMethod(id);
      setPaymentMethods((prev) => prev.filter((p) => p.id !== id));
      showToast('Payment method removed');
    } catch {
      showToast('Could not remove payment method');
    }
  };

  const handleCreateTicket = async () => {
    if (!ticketSubject.trim() || !ticketMsg.trim()) {
      showToast('Enter subject and message');
      return;
    }
    setCreatingTicket(true);
    try {
      await SupportAPI.createTicket({
        subject: ticketSubject.trim(),
        description: ticketMsg.trim(),
        category: 'ORDER',
      });
      setTicketSubject('');
      setTicketMsg('');
      const res = await SupportAPI.getTickets();
      setTicketsList(Array.isArray(res?.data) ? res.data : []);
      showToast('Support ticket submitted');
    } catch (err) {
      showToast(err?.message || 'Could not create ticket');
    } finally {
      setCreatingTicket(false);
    }
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingBottom: totalItemCount > 0 ? 112 : 28 },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[COLORS.brand[700]]}
        />
      }
    >
      {section === 'dashboard' ? (
        <>
          {/* 1. Customer Profile Card (Stitch AccountRewards parity) */}
          <View style={styles.profileCard}>
            <View style={styles.profileLeft}>
              <View style={styles.avatarCircle}>
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
                ) : (
                  <Text style={styles.avatarInitials}>{initials || 'AC'}</Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {displayName}
                </Text>
                <View style={styles.verifiedRow}>
                  <Text style={styles.profilePhone} numberOfLines={1}>
                    {displayPhone}
                  </Text>
                  <BadgeCheck size={14} color={COLORS.brand[700]} />
                </View>
              </View>
            </View>
            <Pressable
              onPress={() => {
                setEditName(displayName);
                setEditPhone(profile?.phone || currentUser?.phone || '');
                openSection('profile');
              }}
              style={styles.editPill}
            >
              <Text style={styles.editPillText}>Edit</Text>
            </Pressable>
          </View>

          {/* 2. Warm Amber-to-Orange Reward Points Hero Card (Stitch AccountRewards parity) */}
          <Pressable onPress={() => openSection('points')}>
            <LinearGradient
              colors={GRADIENTS.pointsHero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.rewardsHeroCard}
            >
              <View style={styles.rewardsHeroTop}>
                <View style={styles.rewardsBadge}>
                  <Star
                    size={12}
                    color={COLORS.accent[600]}
                    fill={COLORS.accent[600]}
                  />
                  <Text style={styles.rewardsBadgeText}>ADAB Rewards</Text>
                </View>
                <Text style={styles.tierText}>{getTierLabel(liveTier)}</Text>
              </View>

              <Text style={styles.pointsFigure}>
                {livePoints.toLocaleString('en-IN')} Reward Points
              </Text>
              <Text style={styles.pointsSub}>
                Worth {formatPrice(livePoints)} on your next neighbourhood order · View Ledger
              </Text>
            </LinearGradient>
          </Pressable>

          {/* 3. 2-Column Quick Actions Grid (Stitch 6 tiles) */}
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.gridWrap}>
            {[
              {
                label: 'My Orders',
                meta: ordersList.length > 0 ? `${ordersList.length} orders` : null,
                bg: '#EEF7F0',
                color: COLORS.brand[700],
                Icon: Receipt,
                onPress: () => navigation.navigate('Orders'),
              },
              {
                label: 'ADAB Wallet',
                meta: formatPrice(liveWallet),
                bg: '#FFF7ED',
                color: COLORS.accent[600],
                Icon: Wallet,
                onPress: () => openSection('wallet'),
              },
              {
                label: 'Saved Addresses',
                meta: savedAddresses.length > 0 ? `${savedAddresses.length} saved` : null,
                bg: '#EFF6FF',
                color: COLORS.brand[700],
                Icon: MapPin,
                onPress: () => navigation.navigate('Addresses'),
              },
              {
                label: 'Wishlist',
                meta: wishlist.length > 0 ? `${wishlist.length} items` : null,
                bg: '#FFF1F2',
                color: COLORS.accent[600],
                Icon: Heart,
                onPress: () => navigation.navigate('Wishlist'),
              },
              {
                label: 'Returns (24h / 7d)',
                meta: null,
                bg: '#F0FDFA',
                color: COLORS.brand[700],
                Icon: ShieldCheck,
                onPress: () => openSection('returns'),
              },
              {
                label: 'Help & Support',
                meta: null,
                bg: COLORS.surface.subtle,
                color: COLORS.brand[700],
                Icon: Headphones,
                onPress: () => openSection('support'),
              },
            ].map((tile) => {
              const Icon = tile.Icon;
              return (
                <Pressable
                  key={tile.label}
                  onPress={tile.onPress}
                  style={({ pressed }) => [
                    styles.quickTile,
                    pressed && { borderColor: COLORS.brand[500] },
                  ]}
                >
                  <View style={[styles.tileIconBox, { backgroundColor: tile.bg }]}>
                    <Icon size={17} color={tile.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tileTitle} numberOfLines={2}>
                      {tile.label}
                    </Text>
                    {tile.meta ? (
                      <Text style={styles.tileMeta} numberOfLines={1}>
                        {tile.meta}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* 4. Account Settings Links (Stitch AccountRewards parity) */}
          <View style={styles.linksCard}>
            {[
              {
                label: 'Notifications',
                badge: unreadNotifications > 0 ? `${unreadNotifications}` : null,
                Icon: Bell,
                onPress: () => openSection('notifications'),
              },
              {
                label: 'Saved Payment Methods',
                Icon: CreditCard,
                onPress: () => openSection('payments'),
              },
              {
                label: 'Notification Preferences',
                Icon: Bell,
                onPress: () => openSection('preferences'),
              },
              {
                label: 'About ADAB & Return Policy',
                Icon: Info,
                onPress: () => openSection('about'),
              },
            ].map((row, idx, arr) => {
              const Icon = row.Icon;
              return (
                <Pressable
                  key={row.label}
                  onPress={row.onPress}
                  style={[
                    styles.linkRow,
                    idx < arr.length - 1 && styles.linkRowDivider,
                  ]}
                >
                  <View style={styles.linkLeft}>
                    <Icon size={18} color={COLORS.text.muted} />
                    <Text style={styles.linkLabel}>{row.label}</Text>
                  </View>
                  <View style={styles.linkRight}>
                    {row.badge ? (
                      <View style={styles.orangeBadge}>
                        <Text style={styles.orangeBadgeText}>{row.badge}</Text>
                      </View>
                    ) : null}
                    <ChevronRight size={17} color={COLORS.text.subtle} />
                  </View>
                </Pressable>
              );
            })}
          </View>

          {/* 5. Sign Out */}
          <Pressable
            onPress={async () => {
              await logout();
              navigation.navigate('Home');
            }}
            style={styles.logoutBtn}
          >
            <LogOut size={16} color={COLORS.semantic.danger} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </Pressable>
        </>
      ) : null}

      {/* SUB-SECTION: Edit Profile */}
      {section === 'profile' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="Edit Profile"
            onBack={() => openSection('dashboard')}
          />
          <Text style={styles.fieldLabel}>Full Name</Text>
          <TextInput
            value={editName}
            onChangeText={setEditName}
            placeholder="Your full name"
            style={styles.input}
          />
          <Text style={styles.fieldLabel}>Mobile Number</Text>
          <TextInput
            value={editPhone}
            onChangeText={setEditPhone}
            keyboardType="phone-pad"
            placeholder="+91 98XXXXXXXX"
            style={styles.input}
          />
          <Pressable
            onPress={handleSaveProfile}
            disabled={savingProfile}
            style={styles.primaryBtn}
          >
            {savingProfile ? (
              <ActivityIndicator size="small" color={COLORS.text.inverse} />
            ) : (
              <Text style={styles.primaryBtnText}>Save Profile</Text>
            )}
          </Pressable>
        </View>
      ) : null}

      {/* SUB-SECTION: Reward Points Ledger */}
      {section === 'points' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="Reward Points Ledger"
            onBack={() => openSection('dashboard')}
          />
          <View style={styles.highlightBox}>
            <Text style={styles.highlightValue}>{livePoints} pts</Text>
            <Text style={styles.highlightSub}>
              1 pt = ₹1 · Tier: {getTierLabel(liveTier)}
            </Text>
          </View>
          {loadingSub ? (
            <ActivityIndicator size="small" color={COLORS.brand[700]} />
          ) : ledger.length === 0 ? (
            <Text style={styles.mutedText}>
              Earn Reward Points on every neighbourhood order delivered.
            </Text>
          ) : (
            ledger.map((row, idx) => (
              <View key={row.id || idx} style={styles.ledgerRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ledgerTitle}>
                    {row.description || row.transaction_type || 'Points Update'}
                  </Text>
                  {row.created_at ? (
                    <Text style={styles.ledgerDate}>
                      {new Date(row.created_at).toLocaleDateString('en-IN')}
                    </Text>
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.ledgerPts,
                    Number(row.points_delta || row.points) < 0 && {
                      color: COLORS.semantic.danger,
                    },
                  ]}
                >
                  {Number(row.points_delta || row.points) > 0 ? '+' : ''}
                  {row.points_delta ?? row.points ?? 0}
                </Text>
              </View>
            ))
          )}
        </View>
      ) : null}

      {/* SUB-SECTION: ADAB Wallet */}
      {section === 'wallet' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="ADAB Wallet"
            onBack={() => openSection('dashboard')}
          />
          <View style={styles.highlightBox}>
            <Text style={styles.highlightValue}>{formatPrice(liveWallet)}</Text>
            <Text style={styles.highlightSub}>
              Instant refunds and wallet cashback can be used at Checkout
            </Text>
          </View>
        </View>
      ) : null}

      {/* SUB-SECTION: Notifications Inbox */}
      {section === 'notifications' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="Notifications"
            onBack={() => openSection('dashboard')}
          />
          {notifications.length > 0 ? (
            <Pressable
              onPress={async () => {
                await CustomerAPI.markAllNotificationsRead().catch(() => {});
                setNotifications((p) => p.map((n) => ({ ...n, is_read: true })));
                await refreshNotifications();
                showToast('All marked as read');
              }}
              style={styles.smallOutlineBtn}
            >
              <Text style={styles.smallOutlineText}>Mark All as Read</Text>
            </Pressable>
          ) : null}
          {loadingSub ? (
            <ActivityIndicator size="small" color={COLORS.brand[700]} />
          ) : notifications.length === 0 ? (
            <Text style={styles.mutedText}>No notifications right now.</Text>
          ) : (
            notifications.map((n, idx) => (
              <Pressable
                key={n.id || idx}
                onPress={async () => {
                  if (!n.is_read && n.id) {
                    await CustomerAPI.markNotificationRead(n.id).catch(() => {});
                    setNotifications((p) =>
                      p.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                    );
                    await refreshNotifications();
                  }
                }}
                style={[styles.notifItem, !n.is_read && styles.notifUnread]}
              >
                <Text style={styles.ledgerTitle}>{n.title || 'Order Update'}</Text>
                <Text style={styles.mutedLeftText}>{n.message || n.body}</Text>
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      {/* SUB-SECTION: Payment Methods */}
      {section === 'payments' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="Saved Payment Methods"
            onBack={() => openSection('dashboard')}
          />
          {loadingSub ? (
            <ActivityIndicator size="small" color={COLORS.brand[700]} />
          ) : paymentMethods.length === 0 ? (
            <Text style={styles.mutedText}>No saved UPI IDs or cards yet.</Text>
          ) : (
            paymentMethods.map((pm) => (
              <View key={pm.id} style={styles.ledgerRow}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.ledgerTitle}>
                      {pm.provider || pm.method_type}
                    </Text>
                    {pm.is_default ? (
                      <View style={styles.defPayBadge}>
                        <Text style={styles.defPayText}>Default</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.ledgerDate}>
                    {pm.last4
                      ? `•••• •••• •••• ${pm.last4}${
                          pm.expiry_month && pm.expiry_year
                            ? ` · Exp ${String(pm.expiry_month).padStart(2, '0')}/${String(pm.expiry_year).slice(-2)}`
                            : ''
                        }`
                      : pm.token_reference || pm.method_type}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {!pm.is_default ? (
                    <Pressable
                      onPress={async () => {
                        try {
                          await CustomerAPI.setDefaultPaymentMethod(pm.id);
                          setPaymentMethods((prev) =>
                            prev.map((x) => ({ ...x, is_default: x.id === pm.id }))
                          );
                          showToast('Default payment method updated');
                        } catch {
                          showToast('Could not update default');
                        }
                      }}
                    >
                      <Text style={styles.setDefText}>Set Default</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => handleDeletePayment(pm.id)}>
                    <Trash2 size={16} color={COLORS.semantic.danger} />
                  </Pressable>
                </View>
              </View>
            ))
          )}

          {!showAddPayForm ? (
            <Pressable
              onPress={() => setShowAddPayForm(true)}
              style={styles.smallOutlineBtn}
            >
              <Plus size={14} color={COLORS.brand[700]} />
              <Text style={styles.smallOutlineText}>Add UPI / Card</Text>
            </Pressable>
          ) : (
            <View style={{ gap: 8 }}>
              <View style={styles.chipRow}>
                {['UPI', 'CARD'].map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => {
                      setPayType(t);
                      setPayProvider(t === 'UPI' ? 'Google Pay / UPI' : 'HDFC Card');
                    }}
                    style={[
                      styles.chip,
                      payType === t && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        payType === t && styles.chipTextActive,
                      ]}
                    >
                      {t}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                value={payProvider}
                onChangeText={setPayProvider}
                placeholder="Provider name"
                style={styles.input}
              />
              <TextInput
                value={payRef}
                onChangeText={setPayRef}
                placeholder={payType === 'UPI' ? 'yourname@upi' : 'Last 4 digits (e.g. 4242)'}
                style={styles.input}
              />
              <Pressable
                onPress={handleAddPayment}
                disabled={savingPay}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>
                  {savingPay ? 'Saving...' : 'Save Payment Method'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : null}

      {/* SUB-SECTION: Notification Preferences */}
      {section === 'preferences' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="Notification Preferences"
            onBack={() => openSection('dashboard')}
          />
          {[
            { key: 'order_updates_sms', label: 'Order Status SMS Updates' },
            { key: 'order_updates_email', label: 'Order & Invoice Emails' },
            { key: 'soundbox_alerts', label: 'Delivery Arrival Alerts' },
            { key: 'promotional_sms', label: 'Neighbourhood Deals & Offers' },
          ].map((item) => (
            <View key={item.key} style={styles.prefRow}>
              <Text style={styles.ledgerTitle}>{item.label}</Text>
              <Switch
                value={Boolean(notifPrefs[item.key])}
                onValueChange={(val) => handleTogglePref(item.key, val)}
                trackColor={{ false: COLORS.border.subtle, true: COLORS.brand[500] }}
                thumbColor={COLORS.text.inverse}
              />
            </View>
          ))}
        </View>
      ) : null}

      {/* SUB-SECTION: Returns */}
      {section === 'returns' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="Returns & Refunds"
            onBack={() => openSection('dashboard')}
          />
          <Text style={styles.mutedLeftText}>
            Fresh perishables: {RETURN_WINDOW_FRESH} · Packaged staples: {RETURN_WINDOW_STANDARD}
          </Text>
          {loadingSub ? (
            <ActivityIndicator size="small" color={COLORS.brand[700]} />
          ) : returnsList.length === 0 ? (
            <Text style={styles.mutedText}>No return requests yet.</Text>
          ) : (
            returnsList.map((r, idx) => (
              <View key={r.id || idx} style={styles.ledgerRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ledgerTitle}>
                    Return #{r.return_number || String(r.id).slice(0, 8)}
                  </Text>
                  <Text style={styles.ledgerDate}>{r.reason || r.status}</Text>
                </View>
                <Text style={styles.ledgerPts}>{r.status}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}

      {/* SUB-SECTION: Help & Support */}
      {section === 'support' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="Help & Support"
            onBack={() => openSection('dashboard')}
          />
          <TextInput
            value={ticketSubject}
            onChangeText={setTicketSubject}
            placeholder="Issue subject (e.g. Missing item)"
            style={styles.input}
          />
          <TextInput
            value={ticketMsg}
            onChangeText={setTicketMsg}
            placeholder="Describe your issue..."
            multiline
            numberOfLines={3}
            style={[styles.input, { minHeight: 80, textAlignVertical: 'top', paddingTop: 10 }]}
          />
          <Pressable
            onPress={handleCreateTicket}
            disabled={creatingTicket}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>
              {creatingTicket ? 'Submitting...' : 'Submit Ticket'}
            </Text>
          </Pressable>
          {ticketsList.length > 0 ? (
            <View style={{ gap: 8, marginTop: 8 }}>
              <Text style={styles.fieldLabel}>Recent Tickets</Text>
              {ticketsList.map((t, idx) => (
                <View key={t.id || idx} style={styles.ledgerRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ledgerTitle}>{t.subject}</Text>
                    <Text style={styles.ledgerDate}>{t.status || 'OPEN'}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* SUB-SECTION: About */}
      {section === 'about' ? (
        <View style={styles.subCard}>
          <SubSectionHeader
            title="About ADAB & Return Policy"
            onBack={() => openSection('dashboard')}
          />
          <Text style={styles.mutedLeftText}>
            ADAB connects you directly with verified neighbourhood kirana stores, dairies, and farms for 14–45 min delivery.
          </Text>
          <Text style={styles.mutedLeftText}>
            • Fresh Produce &amp; Dairy: {RETURN_WINDOW_FRESH} quality guarantee
          </Text>
          <Text style={styles.mutedLeftText}>
            • Packaged Staples: {RETURN_WINDOW_STANDARD} easy replacement window
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surface.bg },
  content: {
    paddingHorizontal: LAYOUT.pagePaddingX,
    paddingTop: 12,
    gap: 12,
  },
  profileCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    ...SHADOWS.card,
  },
  profileLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.brand[700],
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitials: {
    fontFamily: FONTS.extrabold,
    fontSize: 17,
    color: COLORS.text.inverse,
  },
  profileName: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  profilePhone: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
    fontVariant: ['tabular-nums'],
  },
  editPill: {
    backgroundColor: COLORS.brand[100],
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.control,
  },
  editPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[800],
  },
  rewardsHeroCard: {
    borderRadius: RADII.card,
    padding: 16,
    gap: 6,
    ...SHADOWS.card,
  },
  rewardsHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rewardsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  rewardsBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.main,
  },
  tierText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  pointsFigure: {
    fontFamily: FONTS.extrabold,
    fontSize: 26,
    color: COLORS.text.main,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  pointsSub: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    color: COLORS.text.main,
  },
  sectionTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 16,
    color: COLORS.text.main,
    marginTop: 2,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickTile: {
    width: '48.2%',
    minHeight: 64,
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...SHADOWS.card,
  },
  tileIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  tileMeta: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    color: COLORS.brand[700],
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  linksCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  linkRow: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
  },
  linkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  linkLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    color: COLORS.text.main,
  },
  linkRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orangeBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.accent[500],
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  orangeBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
  logoutBtn: {
    minHeight: 46,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: COLORS.semantic.dangerBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: COLORS.semantic.danger,
  },
  subCard: {
    backgroundColor: COLORS.surface.card,
    borderRadius: RADII.card,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    padding: 14,
    gap: 10,
    ...SHADOWS.card,
  },
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
  },
  subBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface.subtle,
    borderWidth: 1,
    borderColor: COLORS.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subTitle: {
    fontFamily: FONTS.extrabold,
    fontSize: 15,
    color: COLORS.text.main,
  },
  fieldLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.text.main,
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
  primaryBtn: {
    minHeight: 44,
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
  highlightBox: {
    backgroundColor: COLORS.brand[50],
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    padding: 14,
    gap: 4,
  },
  highlightValue: {
    fontFamily: FONTS.extrabold,
    fontSize: 22,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  highlightSub: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.text.muted,
  },
  mutedText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    textAlign: 'center',
    paddingVertical: 10,
  },
  mutedLeftText: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.text.muted,
    lineHeight: 19,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
  },
  ledgerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.text.main,
  },
  ledgerDate: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.text.subtle,
    marginTop: 2,
  },
  ledgerPts: {
    fontFamily: FONTS.extrabold,
    fontSize: 13,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: RADII.control,
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    backgroundColor: COLORS.brand[50],
  },
  smallOutlineText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
  notifItem: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surface.subtle,
    gap: 3,
  },
  notifUnread: {
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    minHeight: 34,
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
  chipText: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.text.main },
  chipTextActive: { color: COLORS.text.inverse },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border.subtle,
  },
  defPayBadge: {
    backgroundColor: COLORS.brand[100],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  defPayText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.brand[800],
  },
  setDefText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
  },
});
