import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { COLORS } from '../theme/tokens';
import { AppHeader } from '../components/AppHeader';

// Auth
import {
  KycOnboardingScreen,
  LoginScreen,
  RegStatusScreen,
  RoleSwitcherScreen,
  SignUpScreen,
} from '../screens/auth/AuthScreens';

// Seller
import {
  CartCheckoutScreen,
  ProductDetailScreen,
  QuickPOSScreen,
  SellerCatalogScreen,
  SellerHomeScreen,
  SellerOrdersScreen,
} from '../screens/seller/SellerCoreScreens';
import {
  AIRecommendationsScreen,
  BuyNearbyScreen,
  CreditApplyScreen,
  CreditTermsScreen,
  DeliveryZonesScreen,
  FreightScreen,
  MarketingScreen,
  MasterSearchScreen,
  MessagesScreen,
  PartnerBrandsScreen,
  PartnerOrdersScreen,
  PointsScreen,
  PricingScreen,
  ReportsScreen,
  ReturnsScreen,
  SellerProductsScreen,
} from '../screens/seller/SellerFeatureScreens';
import { StoreSettingsScreen } from '../screens/seller/StoreSettingsScreen';
import {
  FinanceFullScreen,
  QuickPOSFullScreen,
  SellerOrdersFullScreen,
} from '../screens/seller/SellerBatch1Screens';
import {
  MarketingFullScreen,
  PricingFullScreen,
  SellerProductsFullScreen,
} from '../screens/seller/SellerBatch2Screens';
import {
  KycOnboardingFullScreen,
  RegStatusFullScreen,
} from '../screens/seller/SellerBatch3Screens';
import {
  BuyCartFullScreen,
  BuyNearbyFullScreen,
  PartnerBrandsFullScreen,
  PartnerOrdersFullScreen,
} from '../screens/seller/SellerBatch4Screens';
import {
  RecommendationsFullScreen,
  ReportsFullScreen,
} from '../screens/seller/SellerBatch5Screens';

// Distributor
import {
  DistOrdersScreen,
  DistProfileSetupScreen,
  DistReorderScreen,
  DistRequestStatusScreen,
  DistShopOrdersScreen,
  DistTerritoryScreen,
  DistributorHomeScreen,
  ManufacturerDetailScreen,
  ManufacturersDirScreen,
  WarehouseStockScreen,
} from '../screens/distributor/DistributorScreens';

// Manufacturer
import {
  AgingReportScreen,
  CampaignsScreen,
  DistRequestsScreen,
  DistributorsListScreen,
  ManufacturerHomeScreen,
  MfgDispatchScreen,
  MfgOrdersScreen,
  MfgProductsScreen,
  MfgProfileSetupScreen,
  ReconciliationScreen,
  SettlementsScreen,
} from '../screens/manufacturer/ManufacturerScreens';

// Shared
import {
  AuditLogsScreen,
  CreditPaymentsScreen,
  DiscoveryScreen,
  DriversScreen,
  LedgerStatementScreen,
  LogisticsProvidersScreen,
  NotificationsScreen,
  OrderDetailScreen,
  ProfileSettingsScreen,
  TermsPrivacyScreen,
  VehiclesScreen,
} from '../screens/shared/SharedScreens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function SellerTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        header: () => <AppHeader />,
        tabBarActiveTintColor: COLORS.primaryDark,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            HomeTab: 'home-outline',
            CatalogTab: 'bag-handle-outline',
            POSTab: 'calculator-outline',
            OrdersTab: 'receipt-outline',
            ProfileTab: 'person-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse-outline'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="HomeTab" component={SellerHomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="CatalogTab" component={SellerCatalogScreen} options={{ title: 'Buy Stock' }} />
      <Tab.Screen name="POSTab" component={QuickPOSFullScreen} options={{ title: 'POS' }} />
      <Tab.Screen name="OrdersTab" component={SellerOrdersFullScreen} options={{ title: 'Orders' }} />
      <Tab.Screen name="ProfileTab" component={ProfileSettingsScreen} options={{ title: 'Account' }} />
    </Tab.Navigator>
  );
}

function DistributorTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        header: () => <AppHeader />,
        tabBarActiveTintColor: COLORS.b2bDarkGreen,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            DistHomeTab: 'home-outline',
            DistOrdersTab: 'receipt-outline',
            DistReorderTab: 'repeat-outline',
            DistStockTab: 'layers-outline',
            DistProfileTab: 'person-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse-outline'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="DistHomeTab" component={DistributorHomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="DistOrdersTab" component={DistOrdersScreen} options={{ title: 'Orders' }} />
      <Tab.Screen name="DistReorderTab" component={DistReorderScreen} options={{ title: 'Reorder' }} />
      <Tab.Screen name="DistStockTab" component={WarehouseStockScreen} options={{ title: 'Stock' }} />
      <Tab.Screen name="DistProfileTab" component={ProfileSettingsScreen} options={{ title: 'Account' }} />
    </Tab.Navigator>
  );
}

function ManufacturerTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        header: () => <AppHeader />,
        tabBarActiveTintColor: COLORS.primaryDark,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, size }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            MfgHomeTab: 'home-outline',
            MfgProductsTab: 'pricetags-outline',
            MfgOrdersTab: 'receipt-outline',
            MfgDispatchTab: 'bus-outline',
            MfgProfileTab: 'person-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse-outline'} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="MfgHomeTab" component={ManufacturerHomeScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="MfgProductsTab" component={MfgProductsScreen} options={{ title: 'Products' }} />
      <Tab.Screen name="MfgOrdersTab" component={MfgOrdersScreen} options={{ title: 'Orders' }} />
      <Tab.Screen name="MfgDispatchTab" component={MfgDispatchScreen} options={{ title: 'Dispatch' }} />
      <Tab.Screen name="MfgProfileTab" component={ProfileSettingsScreen} options={{ title: 'Account' }} />
    </Tab.Navigator>
  );
}

export const AppNavigator: React.FC = () => {
  const { isAuthenticated, role } = useApp();

  const ActiveTabs =
    role === 'distributor'
      ? DistributorTabs
      : role === 'manufacturer'
      ? ManufacturerTabs
      : SellerTabs;

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: COLORS.surface },
          headerTintColor: COLORS.heading,
          headerTitleStyle: { fontWeight: '800', fontSize: 16 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: COLORS.bg },
        }}
      >
        {!isAuthenticated ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="SignUp" component={SignUpScreen} options={{ title: 'Create Account' }} />
          </>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={ActiveTabs} options={{ headerShown: false }} />

            {/* Auth / KYC / Role */}
            <Stack.Screen name="RoleSwitcher" component={RoleSwitcherScreen} options={{ title: 'Switch Workspace' }} />
            <Stack.Screen name="KycOnboarding" component={KycOnboardingFullScreen} options={{ title: 'Store KYC Onboarding' }} />
            <Stack.Screen name="RegStatus" component={RegStatusFullScreen} options={{ title: 'Application Tracker' }} />

            {/* Seller Portal */}
            <Stack.Screen name="SellerCatalog" component={SellerCatalogScreen} options={{ title: 'Catalog / Buy Stock' }} />
            <Stack.Screen name="ProductDetail" component={ProductDetailScreen} options={{ title: 'Product Detail' }} />
            <Stack.Screen name="CartCheckout" component={CartCheckoutScreen} options={{ title: 'Cart & Checkout' }} />
            <Stack.Screen name="SellerOrders" component={SellerOrdersFullScreen} options={{ title: 'Orders & Tracking' }} />
            <Stack.Screen name="QuickPOS" component={QuickPOSFullScreen} options={{ title: 'Bill Counter (POS)' }} />
            <Stack.Screen name="SellerProducts" component={SellerProductsFullScreen} options={{ title: 'My Products Catalog' }} />
            <Stack.Screen name="Pricing" component={PricingFullScreen} options={{ title: 'Pricing Schedules' }} />
            <Stack.Screen name="Marketing" component={MarketingFullScreen} options={{ title: 'Coupons & Promos' }} />
            <Stack.Screen name="PartnerOrders" component={PartnerOrdersFullScreen} options={{ title: 'B2B Store Orders' }} />
            <Stack.Screen name="DeliveryZones" component={DeliveryZonesScreen} options={{ title: 'Delivery & Zones' }} />
            <Stack.Screen name="CreditApply" component={CreditApplyScreen} options={{ title: 'Apply Credit Line' }} />
            <Stack.Screen name="CreditTerms" component={CreditTermsScreen} options={{ title: 'Credit Terms & Rules' }} />
            <Stack.Screen name="Returns" component={ReturnsScreen} options={{ title: 'Returns & Refunds' }} />
            <Stack.Screen name="MasterSearch" component={MasterSearchScreen} options={{ title: 'Global Search' }} />
            <Stack.Screen name="BuyNearby" component={BuyNearbyFullScreen} options={{ title: 'Nearby Kiranas' }} />
            <Stack.Screen name="BuyCart" component={BuyCartFullScreen} options={{ title: 'Purchase Cart' }} />
            <Stack.Screen name="Points" component={PointsScreen} options={{ title: 'Loyalty Points' }} />
            <Stack.Screen name="Freight" component={FreightScreen} options={{ title: 'Freight & Transport' }} />
            <Stack.Screen name="Messages" component={MessagesScreen} options={{ title: 'Messages' }} />
            <Stack.Screen name="AIRecommendations" component={RecommendationsFullScreen} options={{ title: 'Smart AI Restock' }} />
            <Stack.Screen name="Reports" component={ReportsFullScreen} options={{ title: 'Sales Reports & GSTR' }} />
            <Stack.Screen name="PartnerBrands" component={PartnerBrandsFullScreen} options={{ title: 'Other Store Brands' }} />
            <Stack.Screen name="StoreSettings" component={StoreSettingsScreen} options={{ title: 'Store Settings' }} />

            {/* Distributor Portal */}
            <Stack.Screen name="DistOrders" component={DistOrdersScreen} options={{ title: 'Distributor Orders' }} />
            <Stack.Screen name="DistReorder" component={DistReorderScreen} options={{ title: 'Smart Reorder' }} />
            <Stack.Screen name="WarehouseStock" component={WarehouseStockScreen} options={{ title: 'Warehouse & Stock' }} />
            <Stack.Screen name="DistProfileSetup" component={DistProfileSetupScreen} options={{ title: 'Distributor Profile' }} />
            <Stack.Screen name="ManufacturersDir" component={ManufacturersDirScreen} options={{ title: 'Manufacturers' }} />
            <Stack.Screen name="ManufacturerDetail" component={ManufacturerDetailScreen} options={{ title: 'Manufacturer Detail' }} />
            <Stack.Screen name="DistRequestStatus" component={DistRequestStatusScreen} options={{ title: 'Request Status' }} />
            <Stack.Screen name="DistShopOrders" component={DistShopOrdersScreen} options={{ title: 'Shop Orders' }} />
            <Stack.Screen name="DistTerritory" component={DistTerritoryScreen} options={{ title: 'Territory Management' }} />

            {/* Manufacturer Portal */}
            <Stack.Screen name="MfgProducts" component={MfgProductsScreen} options={{ title: 'Products & Inventory' }} />
            <Stack.Screen name="MfgDispatch" component={MfgDispatchScreen} options={{ title: 'Dispatch & Logistics' }} />
            <Stack.Screen name="MfgProfileSetup" component={MfgProfileSetupScreen} options={{ title: 'Factory Profile' }} />
            <Stack.Screen name="MfgOrders" component={MfgOrdersScreen} options={{ title: 'Manufacturer Orders' }} />
            <Stack.Screen name="DistRequests" component={DistRequestsScreen} options={{ title: 'Distributor Requests' }} />
            <Stack.Screen name="DistributorsList" component={DistributorsListScreen} options={{ title: 'Distributors' }} />
            <Stack.Screen name="AgingReport" component={AgingReportScreen} options={{ title: 'Aging Report' }} />
            <Stack.Screen name="Reconciliation" component={ReconciliationScreen} options={{ title: 'Reconciliation' }} />
            <Stack.Screen name="Settlements" component={SettlementsScreen} options={{ title: 'Settlements' }} />
            <Stack.Screen name="Campaigns" component={CampaignsScreen} options={{ title: 'Trade Campaigns' }} />

            {/* Shared */}
            <Stack.Screen name="CreditPayments" component={FinanceFullScreen} options={{ title: 'Bank Payouts & Money' }} />
            <Stack.Screen name="OrderDetail" component={OrderDetailScreen} options={{ title: 'Order Detail' }} />
            <Stack.Screen name="LedgerStatement" component={LedgerStatementScreen} options={{ title: 'Ledger Statement' }} />
            <Stack.Screen name="AuditLogs" component={AuditLogsScreen} options={{ title: 'Audit Logs' }} />
            <Stack.Screen name="LogisticsProviders" component={LogisticsProvidersScreen} options={{ title: 'Logistics Providers' }} />
            <Stack.Screen name="Drivers" component={DriversScreen} options={{ title: 'Drivers Management' }} />
            <Stack.Screen name="Vehicles" component={VehiclesScreen} options={{ title: 'Vehicles Fleet' }} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
            <Stack.Screen name="Discovery" component={DiscoveryScreen} options={{ title: 'Discover Shops' }} />
            <Stack.Screen name="TermsPrivacy" component={TermsPrivacyScreen} options={{ title: 'Terms & Privacy' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
