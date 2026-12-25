import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../context/AppContext';
import { COLORS, LAYOUT } from '../../theme/tokens';
import BottomNav from './BottomNav';
import FloatingCartBar from './FloatingCartBar';
import LocationSheet from './LocationSheet';
import SiteHeader from './SiteHeader';
import Toast from './Toast';

const HIDE_FLOATING_CART_ROUTES = new Set([
  'Cart',
  'Checkout',
  'OrderSuccess',
  'Login',
  'SignUp',
]);

const HIDE_BOTTOM_NAV_ROUTES = new Set(['Login', 'SignUp']);

/**
 * Reusable Mobile App Shell Wrapper
 * Plugs any screen into the ADAB header, 5-tab bottom navigation,
 * floating cart summary bar, location sheet, and global toast.
 */
export default function AppShell({
  activeRoute = 'Home',
  headerMode = 'home',
  headerTitle = '',
  scrollHeader = false,
  abovePdp = false,
  onBack,
  onNavigateTab,
  onNavigateScreen,
  rightAccessory = null,
  children,
}) {
  const insets = useSafeAreaInsets();
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);

  const {
    currentUser,
    guestLocation,
    selectedAddress,
    selectGuestLocation,
    totalItemCount,
    grandTotal,
    displayStoreName,
    unreadNotifications,
    toastMessage,
    addRecentSearch,
    showToast,
  } = useApp();

  const hideFloatingCart = HIDE_FLOATING_CART_ROUTES.has(activeRoute);
  const hideBottomNav = HIDE_BOTTOM_NAV_ROUTES.has(activeRoute);

  const headerNode =
    headerMode === 'none' ? null : (
      <SiteHeader
        mode={headerMode}
        title={headerTitle}
        rightAccessory={rightAccessory}
        onBack={onBack}
        onOpenLocation={() => setLocationSheetOpen(true)}
        onNavigateHome={() => onNavigateTab('Home')}
        onOpenCart={() => onNavigateScreen('Cart')}
        onOpenLogin={() => onNavigateScreen('Login')}
        onOpenAccount={() =>
          onNavigateScreen(currentUser ? 'Account' : 'Login')
        }
        onOpenPass={() =>
          onNavigateScreen(currentUser ? 'Account' : 'Offers')
        }
        onSubmitSearch={(query) => {
          const clean = String(query || '').trim();
          if (!clean) {
            showToast('Type a product, brand, or shop name to search');
            return;
          }
          addRecentSearch(clean);
          onNavigateScreen('Search', { q: clean });
        }}
        onSelectSearchTerm={(term) => {
          addRecentSearch(term);
          onNavigateScreen('Search', { q: term });
        }}
      />
    );

  const renderedChildren =
    typeof children === 'function'
      ? children({ headerElement: scrollHeader ? headerNode : null })
      : children;

  return (
    <View style={styles.root}>
      {!scrollHeader ? headerNode : null}

      <View
        style={[
          styles.content,
          {
            paddingTop: headerMode === 'none' ? insets.top : 0,
            paddingBottom: hideBottomNav ? 0 : LAYOUT.bottomNavHeight,
          },
        ]}
      >
        {renderedChildren}
      </View>

      <FloatingCartBar
        itemCount={totalItemCount}
        totalPrice={grandTotal}
        storeName={displayStoreName}
        abovePdp={abovePdp}
        hidden={hideFloatingCart}
        onOpenCart={() => onNavigateScreen('Cart')}
      />

      <Toast message={toastMessage} />

      {!hideBottomNav ? (
        <BottomNav
          activeRoute={activeRoute}
          unreadNotifications={unreadNotifications}
          onNavigateTab={onNavigateTab}
        />
      ) : null}

      <LocationSheet
        visible={locationSheetOpen}
        currentLocation={selectedAddress || guestLocation}
        onClose={() => setLocationSheetOpen(false)}
        onSelectLocation={selectGuestLocation}
        onNavigateLogin={() => onNavigateScreen('Login')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface.bg,
    ...(Platform.OS === 'web'
      ? {
          width: '100%',
          maxWidth: 480,
          alignSelf: 'center',
          boxShadow: '0 0 32px rgba(15, 23, 42, 0.08)',
        }
      : null),
  },
  content: {
    flex: 1,
    paddingBottom: LAYOUT.bottomNavHeight,
  },
});
