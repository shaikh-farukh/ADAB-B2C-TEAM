import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Bell } from 'lucide-react-native';
import AppShell from '../components/layout/AppShell';
import { useApp } from '../context/AppContext';
import AccountScreen from '../screens/AccountScreen';
import AddressesScreen from '../screens/AddressesScreen';
import BrandsScreen from '../screens/BrandsScreen';
import BrowseScreen from '../screens/BrowseScreen';
import CartScreen from '../screens/CartScreen';
import CategoriesScreen from '../screens/CategoriesScreen';
import CheckoutScreen from '../screens/CheckoutScreen';
import HomeScreen from '../screens/HomeScreen';
import LoginScreen from '../screens/LoginScreen';
import OffersScreen from '../screens/OffersScreen';
import OrderSuccessScreen from '../screens/OrderSuccessScreen';
import OrdersScreen from '../screens/OrdersScreen';
import ProductDetailScreen from '../screens/ProductDetailScreen';
import SearchScreen from '../screens/SearchScreen';
import ShopsScreen from '../screens/ShopsScreen';
import TrackOrderScreen from '../screens/TrackOrderScreen';
import WishlistScreen from '../screens/WishlistScreen';
import { COLORS, FONTS, RADII } from '../theme/tokens';

const Stack = createNativeStackNavigator();

const ROUTE_META = {
  Home: { headerMode: 'home', title: 'ADAB', scrollHeader: true },
  Categories: { headerMode: 'none', title: 'Shop by Category' },
  Browse: { headerMode: 'none', title: 'Browse Products' },
  Search: { headerMode: 'none', title: 'Search' },
  ProductDetail: { headerMode: 'none', title: 'Product Details', abovePdp: true },
  Shops: { headerMode: 'none', title: 'Local Verified Shops' },
  Brands: { headerMode: 'none', title: 'Brands' },
  Offers: { headerMode: 'none', title: 'Deals & Offers' },
  Wishlist: { headerMode: 'subpage', title: 'Wishlist' },
  Cart: { headerMode: 'none', title: 'Your Cart' },
  Addresses: { headerMode: 'subpage', title: 'Delivery Addresses' },
  Checkout: { headerMode: 'none', title: 'Checkout' },
  OrderSuccess: { headerMode: 'none', title: 'Order Confirmed' },
  Orders: { headerMode: 'subpage', title: 'Orders & Tracking' },
  Track: { headerMode: 'subpage', title: 'Track Delivery' },
  Returns: { headerMode: 'subpage', title: 'Returns & Refunds' },
  Reviews: { headerMode: 'subpage', title: 'My Reviews' },
  Account: { headerMode: 'subpage', title: 'My Account' },
  Points: { headerMode: 'subpage', title: 'Reward Points' },
  Notifications: { headerMode: 'subpage', title: 'Notifications' },
  Help: { headerMode: 'subpage', title: 'Help & Support' },
  Login: { headerMode: 'none', title: 'Sign In' },
};

function withAppShell(routeName, renderContent) {
  return function ShelledScreen({ navigation, route }) {
    const {
      currentUser,
      totalItemCount,
      ordersList,
      unreadNotifications,
    } = useApp();
    const meta = ROUTE_META[routeName] || { headerMode: 'subpage', title: routeName };
    const dynamicTitle =
      route?.params?.storeName ||
      route?.params?.categoryName ||
      route?.params?.brandName ||
      meta.title;

    const liveOrdersCount = (ordersList || []).filter((o) => {
      const s = String(o?.order_status || '').toUpperCase();
      return (
        s &&
        s !== 'DELIVERED' &&
        s !== 'CANCELLED' &&
        s !== 'RETURNED' &&
        s !== 'REFUNDED' &&
        s !== 'FAILED'
      );
    }).length;

    let rightAccessory = null;
    if (routeName === 'Cart' && totalItemCount > 0) {
      rightAccessory = (
        <View style={navStyles.cartPill}>
          <Text style={navStyles.cartPillText}>
            {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'}
          </Text>
        </View>
      );
    } else if (routeName === 'Orders' && currentUser?.id && liveOrdersCount > 0) {
      rightAccessory = (
        <View style={navStyles.cartPill}>
          <View style={navStyles.liveDotRow}>
            <View style={navStyles.liveDot} />
            <Text style={navStyles.cartPillText}>{liveOrdersCount} Live</Text>
          </View>
        </View>
      );
    } else if (routeName === 'Account' && currentUser?.id) {
      rightAccessory = (
        <Pressable
          onPress={() =>
            navigation.navigate('Account', { section: 'notifications' })
          }
          accessibilityLabel={`Notifications, ${unreadNotifications} unread`}
          style={navStyles.notifBellBtn}
        >
          <Bell size={18} color={COLORS.text.main} />
          {unreadNotifications > 0 ? (
            <View style={navStyles.notifBadge}>
              <Text style={navStyles.notifBadgeText}>
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </Text>
            </View>
          ) : null}
        </Pressable>
      );
    }

    const handleBack = () => {
      if (routeName === 'Account') {
        if (route?.params?.section && route.params.section !== 'dashboard') {
          navigation.setParams({ section: 'dashboard' });
          return;
        }
        navigation.navigate('Home');
        return;
      }
      if (routeName === 'Orders' || routeName === 'Addresses' || routeName === 'Wishlist') {
        navigation.navigate('Account', { section: 'dashboard' });
        return;
      }
      if (routeName === 'Track') {
        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.navigate('Orders');
        }
        return;
      }
      if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.navigate('Home');
      }
    };

    return (
      <AppShell
        activeRoute={routeName}
        headerMode={meta.headerMode}
        headerTitle={dynamicTitle}
        scrollHeader={Boolean(meta.scrollHeader)}
        abovePdp={Boolean(meta.abovePdp)}
        rightAccessory={rightAccessory}
        onBack={handleBack}
        onNavigateTab={(tabName) => {
          if (tabName === 'Account') {
            navigation.navigate('Account', { section: 'dashboard' });
          } else {
            navigation.navigate(tabName);
          }
        }}
        onNavigateScreen={(screenName, params) =>
          navigation.navigate(screenName, params)
        }
      >
        {(injectedProps) => renderContent({ navigation, route, ...injectedProps })}
      </AppShell>
    );
  };
}

const HomeRoute = withAppShell('Home', ({ navigation, headerElement }) => (
  <HomeScreen navigation={navigation} headerElement={headerElement} />
));
const CategoriesRoute = withAppShell('Categories', ({ navigation, route }) => (
  <CategoriesScreen navigation={navigation} route={route} />
));
const BrowseRoute = withAppShell('Browse', ({ navigation, route }) => (
  <BrowseScreen navigation={navigation} route={route} />
));
const SearchRoute = withAppShell('Search', ({ navigation, route }) => (
  <SearchScreen navigation={navigation} route={route} />
));
const ProductDetailRoute = withAppShell('ProductDetail', ({ navigation, route }) => (
  <ProductDetailScreen navigation={navigation} route={route} />
));
const ShopsRoute = withAppShell('Shops', ({ navigation }) => (
  <ShopsScreen navigation={navigation} />
));
const BrandsRoute = withAppShell('Brands', ({ navigation, route }) => (
  <BrandsScreen navigation={navigation} route={route} />
));
const OffersRoute = withAppShell('Offers', ({ navigation }) => (
  <OffersScreen navigation={navigation} />
));

const LoginRoute = withAppShell('Login', ({ navigation, route }) => (
  <LoginScreen
    navigation={navigation}
    route={route}
    onSuccess={() => {
      const dest = route?.params?.redirectTo;
      if (dest) {
        navigation.replace(dest, route?.params?.redirectParams);
      } else if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.navigate('Home');
      }
    }}
    onContinueGuest={() => navigation.navigate('Home')}
  />
));

const WishlistRoute = withAppShell('Wishlist', ({ navigation }) => (
  <WishlistScreen navigation={navigation} />
));
const CartRoute = withAppShell('Cart', ({ navigation }) => (
  <CartScreen navigation={navigation} />
));
const AddressesRoute = withAppShell('Addresses', ({ navigation, route }) => (
  <AddressesScreen navigation={navigation} route={route} />
));
const CheckoutRoute = withAppShell('Checkout', ({ navigation }) => (
  <CheckoutScreen navigation={navigation} />
));
const OrderSuccessRoute = withAppShell('OrderSuccess', ({ navigation, route }) => (
  <OrderSuccessScreen navigation={navigation} route={route} />
));
const OrdersRoute = withAppShell('Orders', ({ navigation, route }) => (
  <OrdersScreen navigation={navigation} route={route} />
));
const TrackRoute = withAppShell('Track', ({ navigation, route }) => (
  <TrackOrderScreen navigation={navigation} route={route} />
));
const AccountRoute = withAppShell('Account', ({ navigation, route }) => (
  <AccountScreen navigation={navigation} route={route} />
));

export default function RootNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{ headerShown: false, animation: 'none' }}
    >
      <Stack.Screen name="Home" component={HomeRoute} />
      <Stack.Screen name="Categories" component={CategoriesRoute} />
      <Stack.Screen name="Browse" component={BrowseRoute} />
      <Stack.Screen name="Search" component={SearchRoute} />
      <Stack.Screen name="ProductDetail" component={ProductDetailRoute} />
      <Stack.Screen name="Shops" component={ShopsRoute} />
      <Stack.Screen name="Brands" component={BrandsRoute} />
      <Stack.Screen name="Offers" component={OffersRoute} />
      <Stack.Screen name="Wishlist" component={WishlistRoute} />
      <Stack.Screen name="Cart" component={CartRoute} />
      <Stack.Screen name="Addresses" component={AddressesRoute} />
      <Stack.Screen name="Checkout" component={CheckoutRoute} />
      <Stack.Screen name="OrderSuccess" component={OrderSuccessRoute} />
      <Stack.Screen name="Orders" component={OrdersRoute} />
      <Stack.Screen name="Track" component={TrackRoute} />
      <Stack.Screen name="Account" component={AccountRoute} />
      <Stack.Screen name="Login" component={LoginRoute} />
    </Stack.Navigator>
  );
}

const navStyles = StyleSheet.create({
  cartPill: {
    backgroundColor: COLORS.brand[50],
    borderWidth: 1,
    borderColor: COLORS.brand[200],
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  cartPillText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.brand[700],
    fontVariant: ['tabular-nums'],
  },
  liveDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.brand[600],
  },
  notifBellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.accent[500],
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  notifBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.text.inverse,
    fontVariant: ['tabular-nums'],
  },
});
