import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useSeller } from '../context/SellerContext';
import { useOrders } from '../hooks/useOrders';
import { useTranslation } from '../context/LanguageContext';
import { sellerApi } from '../api/sellerApi';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';

export default function HomePage() {
  const { profile, store, dashboardMetrics, storeTiming } = useSeller();
  const { orders = [] } = useOrders();
  const { t } = useTranslation();
  const [proMode, setProMode] = useState(false);
  const [chartData, setChartData] = useState([]);
  const [analyticsSummary, setAnalyticsSummary] = useState(null);

  const cachedOrders = useMemo(() => {
    try {
      const saved = localStorage.getItem('seller_orders_cache');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }, []);

  useEffect(() => {
    if (proMode) {
      sellerApi.getAnalytics().then(res => {
        if (res?.data) {
          setChartData(res.data.chartData || []);
          setAnalyticsSummary(res.data.summary);
        }
      }).catch(console.error);
    }
  }, [proMode]);

  const ownerName = profile?.full_name || 'Seller';
  const storeName = store?.store_name || 'My Store';
  const radius = store?.delivery_radius_km !== undefined && store?.delivery_radius_km !== null
    ? `${Math.round(Number(store.delivery_radius_km))} km`
    : '10 km';

  const pendingCount = parseInt(dashboardMetrics?.pending_orders) || cachedOrders.filter(o => (o.status || '').toLowerCase() === 'new' || (o.status || '').toLowerCase() === 'pending').length;
  const totalOrdersCount = analyticsSummary?.total_orders || parseInt(dashboardMetrics?.total_orders) || cachedOrders.length || 0;
  const totalRevenue = analyticsSummary?.total_revenue || dashboardMetrics?.total_revenue || 0;


  return (
    <section id="sec-home" className="space-y-5">
      {/* Simple / Pro Mode Selector Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-lg font-bold shadow-sm">
            <i className="fa-solid fa-wand-magic-sparkles"></i>
          </div>
          <div>
            <div className="font-extrabold text-sm text-gray-900 flex items-center gap-2">
              <span>{t('shopkeeperMode', 'Shopkeeper Mode')}</span>
              <span id="shopModeBadge" className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${proMode ? 'bg-indigo-100 text-indigo-800 border border-indigo-300' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'}`}>
                {proMode ? t('modeAdvancedPro', 'ADVANCED PRO') : t('modeSimpleEasy', 'SIMPLE & EASY')}
              </span>
            </div>
            <p className="text-xs text-gray-600">
              {proMode ? t('modeProDesc', 'Full analytics, margin calculators, and enterprise inventory controls.') : t('modeEasyDesc', 'Designed for fast counter billing, quick product addition, and daily money tracking without technical complexity.')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-gray-200 shadow-sm">
          <button 
            onClick={() => setProMode(false)} 
            id="btnModeSimple" 
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${!proMode ? 'bg-emerald-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
          >
            <i className="fa-solid fa-face-smile mr-1"></i> {t('btnEasyMode', 'Easy Mode')}
          </button>
          <button 
            onClick={() => setProMode(true)} 
            id="btnModePro" 
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${proMode ? 'bg-indigo-600 text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
          >
            <i className="fa-solid fa-sliders mr-1"></i> {t('btnProMode', 'Advanced (Pro)')}
          </button>
        </div>
      </div>

      {/* Conditional Rendering based on Mode */}
      {!proMode ? (
        <>
          {/* Easy 4-Card Shopkeeper Hub (Big, Clear & Visual) */}
          <div id="easySellerHub" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* 1. Billing Counter */}
            <Link to="/pos" className="p-5 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white text-left shadow-lg shadow-indigo-500/20 hover:scale-[1.02] transition-all relative overflow-hidden group block">
              <div className="flex items-center justify-between mb-3">
                <span className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-bold"><i className="fa-solid fa-cash-register"></i></span>
                <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-white/25">{t('oneClickBillBadge', '1-CLICK BILL')}</span>
              </div>
              <div className="font-extrabold text-xl">{t('quickBillCounter', 'Quick Bill Counter')}</div>
              <p className="text-xs text-indigo-100 mt-1">{t('quickBillCounterDesc', 'Scan barcode or tap items to bill walk-in customers instantly.')}</p>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-white bg-white/15 px-3 py-1.5 rounded-lg w-fit">
                <span>{t('openPosCounter', 'Open POS Counter')}</span> <i className="fa-solid fa-arrow-right text-[10px] group-hover:translate-x-1 transition-transform"></i>
              </div>
            </Link>

            {/* 2. Customer App Orders */}
            <Link to="/orders" className="p-5 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white text-left shadow-lg shadow-emerald-600/20 hover:scale-[1.02] transition-all relative overflow-hidden group block">
              <div className="flex items-center justify-between mb-3">
                <span className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-bold"><i className="fa-solid fa-bag-shopping"></i></span>
                {pendingCount > 0 ? (
                  <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-amber-400 text-amber-950 animate-pulse">{pendingCount} {t('pendingBadge', 'PENDING')}</span>
                ) : (
                  <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-300 text-emerald-950">{t('allClearBadge', 'ALL CLEAR')}</span>
                )}
              </div>
              <div className="font-extrabold text-xl">{t('customerOrders', 'Customer Orders')}</div>
              <p className="text-xs text-emerald-100 mt-1">{t('customerOrdersDesc', 'Accept & pack orders from nearby customers ({city} {radius} zone).', { city: store?.city || 'Local', radius })}</p>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-white bg-white/15 px-3 py-1.5 rounded-lg w-fit">
                <span>{t('view', 'View')} {totalOrdersCount} {t('customerOrders', 'Orders')}</span> <i className="fa-solid fa-arrow-right text-[10px] group-hover:translate-x-1 transition-transform"></i>
              </div>
            </Link>

            {/* 3. Add Item / Products */}
            <Link to="/products" className="p-5 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white text-left shadow-lg shadow-amber-500/20 hover:scale-[1.02] transition-all relative overflow-hidden group block">
              <div className="flex items-center justify-between mb-3">
                <span className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-bold"><i className="fa-solid fa-plus"></i></span>
                <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-white/25">{t('catalogBadge', 'CATALOG')}</span>
              </div>
              <div className="font-extrabold text-xl">{t('myProductsStock', 'My Products & Stock')}</div>
              <p className="text-xs text-amber-100 mt-1">{t('myProductsStockDesc', 'Manage listings, edit prices, live stock, and add items quickly.')}</p>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-white bg-white/15 px-3 py-1.5 rounded-lg w-fit">
                <span>{t('manageProducts', 'Manage Products')}</span> <i className="fa-solid fa-arrow-right text-[10px] group-hover:translate-x-1 transition-transform"></i>
              </div>
            </Link>

            {/* 4. Today's Bank Money & Payouts */}
            <Link to="/finance" className="p-5 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-800 text-white text-left shadow-lg shadow-purple-600/20 hover:scale-[1.02] transition-all relative overflow-hidden group block">
              <div className="flex items-center justify-between mb-3">
                <span className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-2xl font-bold"><i className="fa-solid fa-building-columns"></i></span>
                <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-400 text-emerald-950 font-mono">{t('earningsBadge', 'EARNINGS')}</span>
              </div>
              <div className="font-extrabold text-xl">{t('myBankMoney', 'My Bank Money')}</div>
              <p className="text-xs text-purple-100 mt-1">{t('myBankMoneyDesc', 'Direct settlement to linked bank account with zero deductions.')}</p>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-white bg-white/15 px-3 py-1.5 rounded-lg w-fit">
                <span>{t('moneySummary', 'Money Summary')}</span> <i className="fa-solid fa-arrow-right text-[10px] group-hover:translate-x-1 transition-transform"></i>
              </div>
            </Link>
          </div>

          {/* Smart AI Restock Demand Callout (Easy Mode) */}
          <Link to="/recommendations" className="card p-4 bg-gradient-to-r from-purple-50 via-indigo-50 to-white border-2 border-dashed border-purple-200 hover:border-purple-400 hover:shadow-md transition-all flex items-center justify-between gap-4 block">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 text-white flex items-center justify-center text-xl shadow-md shrink-0">
                <i className="fa-solid fa-wand-magic-sparkles"></i>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-gray-900 text-base">{t('smartAiRestockDemand', 'Smart AI Restock Demand & Product Ideas')}</h3>
                  <span className="bg-purple-100 text-purple-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">{t('aiDrivenBadge', 'AI DRIVEN')}</span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">{t('smartAiRestockDemandDesc', 'Discover what items are in high demand nearby, what to restock, and buyer opportunities.')}</p>
              </div>
            </div>
            <div className="btn-primary !bg-purple-600 hover:!bg-purple-700 !text-xs !py-2 !px-4 flex items-center gap-1.5 shrink-0 hidden sm:flex">
              <span>{t('openAiIdeas', 'Open AI Ideas')}</span> <i className="fa-solid fa-arrow-right text-[10px]"></i>
            </div>
          </Link>

          {/* Easy Mode Metrics - Simple & Friendly */}
          <div className="grid grid-cols-2 gap-4">
            <div className="card p-5 bg-gradient-to-br from-green-50 to-emerald-50 border border-green-100 hover:shadow-md transition-all">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-green-200 text-green-700 flex items-center justify-center text-xl shadow-sm"><i className="fa-solid fa-indian-rupee-sign"></i></div>
                <div>
                  <div className="text-[10px] font-extrabold text-green-800 uppercase tracking-widest mb-0.5">{t('lifetimeSales', 'LIFETIME SALES')}</div>
                  <div className="text-3xl font-black text-gray-900">₹{parseFloat(dashboardMetrics?.total_revenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
                </div>
              </div>
            </div>
            
            <div className="card p-5 bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-100 hover:shadow-md transition-all">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-orange-200 text-orange-700 flex items-center justify-center text-xl shadow-sm"><i className="fa-solid fa-box-open"></i></div>
                <div>
                  <div className="text-[10px] font-extrabold text-orange-800 uppercase tracking-widest mb-0.5">{t('toPackAndShip', 'TO PACK & SHIP')}</div>
                  <div className="text-3xl font-black text-gray-900">{pendingCount} <span className="text-sm font-bold text-orange-600 tracking-normal">{t('waiting', 'waiting')}</span></div>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h2 className="font-bold mb-3">{t('threeSimpleSteps', '3 Simple Steps')}</h2>
            <div className="grid sm:grid-cols-2 gap-4 text-sm mb-4">
              <div className="p-4 rounded-xl bg-green-50 border border-green-200"><div className="font-bold text-green-800 mb-1"><i className="fa-solid fa-mobile-screen mr-1"></i> {t('appOrdersNearbyOnly', 'App Orders = Nearby Only')}</div><p className="text-gray-600 text-xs">{t('appOrdersNearbyDesc', 'Customers within your {radius} zone • bike/van delivery • fast & same-day', { radius })}</p></div>
              <div className="p-4 rounded-xl bg-orange-50 border border-orange-200"><div className="font-bold text-orange-800 mb-1"><i className="fa-solid fa-store mr-1"></i> {t('storeOrdersAnyDistance', 'Store Orders = Any Distance')}</div><p className="text-gray-600 text-xs">{t('storeOrdersAnyDistanceDesc', 'Other shops can order from anywhere • truck, freight, export • no radius limit')}</p></div>
            </div>
            <div className="grid sm:grid-cols-3 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-green-50 text-center"><div className="w-10 h-10 rounded-full bg-green-600 text-white font-extrabold flex items-center justify-center mx-auto mb-2">1</div><div className="font-bold text-green-800 mb-1">{t('stepSellTitle', 'Sell')}</div><p className="text-gray-600 text-xs">{t('stepSellDesc', 'Nearby customers + far-away stores')}</p></div>
              <div className="p-4 rounded-xl bg-blue-50 text-center"><div className="w-10 h-10 rounded-full bg-blue-600 text-white font-extrabold flex items-center justify-center mx-auto mb-2">2</div><div className="font-bold text-blue-800 mb-1">{t('stepBuyTitle', 'Buy')}</div><p className="text-gray-600 text-xs">{t('stepBuyDesc', 'Search any store nationwide')}</p></div>
              <div className="p-4 rounded-xl bg-purple-50 text-center"><div className="w-10 h-10 rounded-full bg-purple-600 text-white font-extrabold flex items-center justify-center mx-auto mb-2">3</div><div className="font-bold text-purple-800 mb-1">{t('stepGetPaidTitle', 'Get Paid')}</div><p className="text-gray-600 text-xs">{t('stepGetPaidDesc', 'Bank payouts • points on sell & buy')}</p></div>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Main Overview Banner */}
          <div className="p-6 rounded-2xl text-white shadow-md border border-green-700/30 bg-gradient-to-br from-green-700 to-emerald-600">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-green-100 text-sm">{t('welcomeBack', 'Welcome back')}</p>
                <h1 className="text-2xl font-extrabold mt-0.5">{ownerName} • {storeName}</h1>
                <p className="text-green-100 text-xs sm:text-sm mt-1 max-w-lg">{t('welcomeDesc', 'Everything you need to sell to customers, restock goods, and manage daily payouts.')}</p>
              </div>
              <div className="flex gap-2">
                <Link to="/onboarding" className="px-3.5 py-2 rounded-xl bg-white/20 backdrop-blur text-white text-xs font-bold border border-white/30 hover:bg-white/30 transition flex items-center gap-1.5">
                  <i className="fa-solid fa-id-card"></i> {t('kycAndVerification', 'KYC & Verification')}
                </Link>
                <Link to="/pos" className="px-4 py-2 rounded-xl bg-white text-green-800 text-xs font-extrabold shadow-sm hover:bg-green-50 transition flex items-center gap-1.5">
                  <i className="fa-solid fa-bolt text-amber-500"></i> {t('openCounter', 'Open Counter')}
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" id="proStatsBar">
            <div className="card p-4 border-l-4 border-l-blue-500">
              <div className="text-xs text-gray-500">{t('totalOrders', 'Total Orders')}</div>
              <div className="text-2xl font-extrabold mt-1 text-gray-900">{totalOrdersCount}</div>
              <div className="text-[10px] text-green-600 font-bold mt-1">{t('lifetimeCustomerOrders', 'Lifetime customer orders')}</div>
            </div>
            <div className="card p-4 border-l-4 border-l-orange-500">
              <div className="text-xs text-gray-500">{t('actionRequired', 'Action Required')}</div>
              <div className="text-2xl font-extrabold mt-1 text-orange-600">{pendingCount}</div>
              <div className="text-[10px] text-orange-600 font-bold mt-1">
                {pendingCount > 0
                  ? t('ordersToProcess', '{count} orders to process', { count: pendingCount })
                  : t('allCaughtUp', 'All caught up')}
              </div>
            </div>
            <div className="card p-4 border-l-4 border-l-green-500">
              <div className="text-xs text-gray-500">{t('totalRevenue', 'Total Revenue')}</div>
              <div className="text-2xl font-extrabold mt-1 text-green-700">₹{parseFloat(totalRevenue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
              <div className="text-[10px] text-gray-400 mt-0.5">{t('lifetimeRevenue', 'Lifetime revenue')}</div>
            </div>
            <div className="card p-4 border-l-4 border-l-purple-500">
              <div className="text-xs text-gray-500">{t('activeProducts', 'Active Products')}</div>
              <div className="text-2xl font-extrabold mt-1 text-purple-700">{dashboardMetrics?.total_products || 0}</div>
              <div className="text-[10px] text-gray-400 mt-0.5">{t('listingsInStore', 'Listings in your store')}</div>
            </div>
          </div>

          {/* Interactive Analytics Dashboard */}
          <div className="card p-6 bg-white border border-gray-100 shadow-sm rounded-2xl">
            <h2 className="font-bold text-gray-900 mb-6 flex justify-between items-center">
              <span>{t('salesRevenueAnalytics', 'Sales & Revenue Analytics')} <span className="text-xs font-normal text-gray-500 ml-2">{t('last30Days', '(Last 30 Days)')}</span></span>
            </h2>
            <div className="grid lg:grid-cols-2 gap-8">
              {/* Revenue Area Chart */}
              <div className="h-64">
                <h3 className="text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-4">{t('dailyRevenue', 'Daily Revenue (₹)')}</h3>
                {chartData && chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} tickFormatter={(val) => `₹${val/1000}k`} />
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                      <RechartsTooltip 
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                        formatter={(value) => [`₹${value}`, t('totalRevenue', 'Revenue')]}
                      />
                      <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                    {t('notEnoughDataChart', 'Not enough data to display chart')}
                  </div>
                )}
              </div>
              
              {/* Orders Bar Chart */}
              <div className="h-64">
                <h3 className="text-xs font-extrabold text-gray-500 uppercase tracking-wider mb-4">{t('dailyOrders', 'Daily Orders')}</h3>
                {chartData && chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 5, right: 0, left: -20, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: '#6b7280' }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                      <RechartsTooltip 
                        contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                        cursor={{ fill: '#f3f4f6' }}
                      />
                      <Bar dataKey="orders" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-gray-400 bg-gray-50 rounded-xl border border-dashed border-gray-200">
                    {t('notEnoughDataChart', 'Not enough data to display chart')}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-bold text-gray-900 mb-3">{t('quickActions', 'Quick Actions')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <Link to="/products" className="card p-4 text-left hover:border-green-300 hover:shadow-md transition-all block"><i className="fa-solid fa-plus text-green-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('manageProducts', 'Manage Products')}</div><div className="text-xs text-gray-500">{t('myProductsStock', 'Own brand, stock, or listings')}</div></Link>
              <Link to="/mastersearch" className="card p-4 text-left hover:border-blue-300 hover:shadow-md transition-all border-blue-100 bg-blue-50/30 block"><i className="fa-solid fa-magnifying-glass text-blue-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('navMasterSearch', 'Search & Buy')}</div><div className="text-xs text-gray-500">{t('findAnythingStore', 'Find anything from any store')}</div></Link>
              <Link to="/recommendations" className="card p-4 text-left hover:border-purple-300 hover:shadow-md transition-all border-purple-100 bg-purple-50/20 block"><i className="fa-solid fa-wand-magic-sparkles text-purple-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('navSmartRestock', 'Smart AI Restock Demand')}</div><div className="text-xs text-gray-500">{t('productIdeasWhatToSell', 'Product ideas · what to sell & buy')}</div></Link>
              <Link to="/pos" className="card p-4 text-left hover:border-indigo-300 hover:shadow-md transition-all border-indigo-100 bg-indigo-50/30 block"><i className="fa-solid fa-cash-register text-indigo-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('posTitle', 'Bill Counter')}</div><div className="text-xs text-gray-500">{t('billCounterCustomerStore', 'POS • customer or store')}</div></Link>
              <Link to="/orders" className="card p-4 text-left hover:border-green-300 hover:shadow-md transition-all block"><i className="fa-solid fa-bell text-orange-500 text-lg mb-2"></i><div className="font-bold text-sm">{t('checkOrders', 'Check Orders')}</div><div className="text-xs text-gray-500">{totalOrdersCount} {t('totalOrders', 'total')} • {pendingCount} {t('waiting', 'need action')}</div></Link>
              <Link to="/buy" className="card p-4 text-left hover:border-green-300 hover:shadow-md transition-all block"><i className="fa-solid fa-cart-shopping text-blue-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('restockNearby', 'Restock Nearby')}</div><div className="text-xs text-gray-500">{t('buyNearbyStores', 'Buy from nearby stores')}</div></Link>
              <Link to="/credit-apply" className="card p-4 text-left hover:border-purple-300 hover:shadow-md transition-all border-purple-100 block"><i className="fa-solid fa-hand-holding-dollar text-purple-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('applyForCredit', 'Apply for Credit')}</div><div className="text-xs text-gray-500">{t('adabLineOrShopCredit', 'ADAB line or shop credit')}</div></Link>
              <Link to="/finance" className="card p-4 text-left hover:border-green-300 hover:shadow-md transition-all block"><i className="fa-solid fa-money-bill-transfer text-green-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('withdrawMoney', 'Withdraw Money')}</div><div className="text-xs text-gray-500">{t('viewPayoutSettlements', 'View payout settlements')}</div></Link>
              <Link to="/returns" className="card p-4 text-left hover:border-rose-300 hover:shadow-md transition-all block"><i className="fa-solid fa-rotate-left text-rose-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('navReturns', 'Returns & Refunds')}</div><div className="text-xs text-gray-500">{t('customerOrders', 'Customer return requests')}</div></Link>
              <Link to="/delivery" className="card p-4 text-left hover:border-emerald-300 hover:shadow-md transition-all block"><i className="fa-solid fa-motorcycle text-emerald-600 text-lg mb-2"></i><div className="font-bold text-sm">{t('navDelivery', 'Delivery')}</div><div className="text-xs text-gray-500">{t('deliveryZonesFleet', 'Zones, radius & fleet channels')}</div></Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 mt-6">
            <div className="card p-5">
              <h3 className="font-bold mb-2">{t('deliveryStatus', 'Delivery Status')}</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-orange-700 font-bold flex items-center gap-1.5"><i className="fa-solid fa-bolt text-amber-500"></i> {t('fast45m', 'Fast 45m')}</span>
                  <span>{t('ordersCountSuffix', '{count} orders', { count: orders.filter(o => (o.delivery_mode || '').includes('fast')).length })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-700 font-bold flex items-center gap-1.5"><i className="fa-solid fa-truck-fast text-blue-600"></i> {t('sameDay', 'Same-day')}</span>
                  <span>{t('ordersCountSuffix', '{count} orders', { count: orders.filter(o => (o.delivery_mode || '').includes('same')).length })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-green-700 font-bold flex items-center gap-1.5"><i className="fa-solid fa-calendar-days text-green-600"></i> {t('normalDelivery', 'Normal')}</span>
                  <span>{t('ordersCountSuffix', '{count} orders', { count: orders.filter(o => !(o.delivery_mode || '').includes('fast') && !(o.delivery_mode || '').includes('same')).length })}</span>
                </div>
              </div>
            </div>
            <Link to="/regstatus" className="card p-5 cursor-pointer hover:border-green-300 transition-all block">
              <h3 className="font-bold mb-2 text-gray-900">{t('storeVerificationStatus', 'Store Verification Status')} <i className="fa-solid fa-chevron-right text-xs text-gray-400 ml-1"></i></h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>{t('gstinStatus', 'GSTIN Status')}</span>
                  <span className="text-green-700 font-bold flex items-center gap-1">
                    <i className="fa-solid fa-circle-check text-green-600"></i> {profile?.gstin ? t('verified', 'Verified') : t('active', 'Active')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t('kycStatus', 'KYC Status')}</span>
                  <span className="text-green-700 font-bold flex items-center gap-1">
                    <i className="fa-solid fa-circle-check text-green-600"></i> {profile?.kyc_status ? (profile.kyc_status === 'APPROVED' ? t('verified', 'Verified') : profile.kyc_status) : t('verified', 'Verified')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t('storeOperatingStatus', 'Store Operating Status')}</span>
                  <span className={`font-bold flex items-center gap-1 ${storeTiming?.isOpen ? 'text-green-700' : 'text-amber-700'}`}>
                    <i className={`fa-solid ${storeTiming?.isOpen ? 'fa-circle-check text-green-600' : 'fa-circle-xmark text-amber-600'}`}></i>
                    {storeTiming?.isOpen ? t('openOnline', 'Open (Online)') : t('closedOffline', 'Closed (Offline)')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t('accountHealth', 'Account Health')}</span>
                  <span className="text-green-700 font-bold">{t('goodStanding', 'Good Standing')}</span>
                </div>
              </div>
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
