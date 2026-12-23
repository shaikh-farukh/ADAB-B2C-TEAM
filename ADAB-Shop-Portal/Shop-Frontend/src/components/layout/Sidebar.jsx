import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSeller } from '../../context/SellerContext';
import { useTranslation } from '../../context/LanguageContext';
import { sellerApi } from '../../api/sellerApi';

export default function Sidebar() {
  const {
    store,
    profile,
    kycSteps,
    isCriticalSetupDone,
    isApplicationSubmitted = false,
    isKycApproved = false,
    isKycRejected = false,
    dashboardMetrics,
    logout
  } = useSeller();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showFaqModal, setShowFaqModal] = useState(false);
  const storeName = store?.store_name || 'My Store';
  const initial = (storeName || 'S').substring(0, 2).toUpperCase();
  const lastFetchRef = useRef(0);

  const [buyCartCount, setBuyCartCount] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('adab_buy_cart') || '[]');
      return Array.isArray(saved) ? saved.length : 0;
    } catch (e) {
      return 0;
    }
  });

  const [ordersCount, setOrdersCount] = useState(() => {
    try {
      const cachedCounts = JSON.parse(localStorage.getItem('seller_sidebar_counts') || '{}');
      if (typeof cachedCounts.orders === 'number') return cachedCounts.orders;
      const cachedOrders = JSON.parse(localStorage.getItem('seller_orders_cache') || '[]');
      if (Array.isArray(cachedOrders) && cachedOrders.length > 0) return cachedOrders.length;
    } catch (e) {}
    return parseInt(dashboardMetrics?.total_orders, 10) || 0;
  });
  const [b2bCount, setB2bCount] = useState(() => {
    try {
      const cachedCounts = JSON.parse(localStorage.getItem('seller_sidebar_counts') || '{}');
      if (typeof cachedCounts.b2b === 'number') return cachedCounts.b2b;
      const cachedB2B = JSON.parse(localStorage.getItem('seller_b2b_cache') || '[]');
      if (Array.isArray(cachedB2B) && cachedB2B.length > 0) return cachedB2B.length;
    } catch (e) {}
    return parseInt(dashboardMetrics?.total_b2b_orders, 10) || 0;
  });
  const [returnsCount, setReturnsCount] = useState(() => {
    try {
      const cachedCounts = JSON.parse(localStorage.getItem('seller_sidebar_counts') || '{}');
      if (typeof cachedCounts.returns === 'number') return cachedCounts.returns;
      const cachedReturns = JSON.parse(localStorage.getItem('seller_returns_cache') || '[]');
      if (Array.isArray(cachedReturns) && cachedReturns.length > 0) return cachedReturns.length;
    } catch (e) {}
    return parseInt(dashboardMetrics?.total_returns, 10) || 0;
  });
  const [messagesCount, setMessagesCount] = useState(() => {
    try {
      const cachedCounts = JSON.parse(localStorage.getItem('seller_sidebar_counts') || '{}');
      if (typeof cachedCounts.messages === 'number') return cachedCounts.messages;
    } catch (e) {}
    return parseInt(dashboardMetrics?.unread_messages, 10) || 0;
  });

  useEffect(() => {
    try {
      localStorage.setItem('seller_sidebar_counts', JSON.stringify({
        orders: ordersCount,
        b2b: b2bCount,
        returns: returnsCount,
        messages: messagesCount
      }));
    } catch (e) {}
  }, [ordersCount, b2bCount, returnsCount, messagesCount]);

  useEffect(() => {
    if (dashboardMetrics?.total_orders !== undefined) {
      setOrdersCount(parseInt(dashboardMetrics.total_orders, 10) || 0);
    }
    if (dashboardMetrics?.total_b2b_orders !== undefined) {
      setB2bCount(parseInt(dashboardMetrics.total_b2b_orders, 10) || 0);
    }
    if (dashboardMetrics?.total_returns !== undefined) {
      setReturnsCount(parseInt(dashboardMetrics.total_returns, 10) || 0);
    }
    if (dashboardMetrics?.unread_messages !== undefined) {
      setMessagesCount(parseInt(dashboardMetrics.unread_messages, 10) || 0);
    }
  }, [
    dashboardMetrics?.total_orders,
    dashboardMetrics?.total_b2b_orders,
    dashboardMetrics?.total_returns,
    dashboardMetrics?.unread_messages
  ]);

  useEffect(() => {
    const handleCartUpdate = () => {
      try {
        const saved = JSON.parse(localStorage.getItem('adab_buy_cart') || '[]');
        setBuyCartCount(Array.isArray(saved) ? saved.length : 0);
      } catch (e) {
        setBuyCartCount(0);
      }
    };
    window.addEventListener('adab-cart-updated', handleCartUpdate);
    return () => window.removeEventListener('adab-cart-updated', handleCartUpdate);
  }, []);

  // Real-time socket event listeners for live badges
  useEffect(() => {
    const handleOrdersUpdate = (e) => {
      const count = e.detail?.count !== undefined ? e.detail.count : (Array.isArray(e.detail?.orders) ? e.detail.orders.length : null);
      if (typeof count === 'number') setOrdersCount(count);
    };
    const handleB2bUpdate = (e) => {
      const count = e.detail?.count !== undefined ? e.detail.count : (Array.isArray(e.detail?.orders) ? e.detail.orders.length : null);
      if (typeof count === 'number') setB2bCount(count);
    };
    const handleReturnsUpdate = (e) => {
      const count = e.detail?.count !== undefined ? e.detail.count : (Array.isArray(e.detail?.returns) ? e.detail.returns.length : null);
      if (typeof count === 'number') setReturnsCount(count);
    };
    const handleMessagesUpdate = (e) => {
      if (typeof e.detail?.count === 'number') setMessagesCount(e.detail.count);
    };

    window.addEventListener('adab-orders-updated', handleOrdersUpdate);
    window.addEventListener('adab-b2b-updated', handleB2bUpdate);
    window.addEventListener('adab-returns-updated', handleReturnsUpdate);
    window.addEventListener('adab-messages-updated', handleMessagesUpdate);

    return () => {
      window.removeEventListener('adab-orders-updated', handleOrdersUpdate);
      window.removeEventListener('adab-b2b-updated', handleB2bUpdate);
      window.removeEventListener('adab-returns-updated', handleReturnsUpdate);
      window.removeEventListener('adab-messages-updated', handleMessagesUpdate);
    };
  }, []);

  // Fallback initial counts fetch: only when dashboardMetrics has not supplied them after delay
  useEffect(() => {
    let isMounted = true;
    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    const hasMetrics = dashboardMetrics && (
      dashboardMetrics.total_orders !== undefined ||
      dashboardMetrics.total_b2b_orders !== undefined ||
      dashboardMetrics.total_returns !== undefined ||
      dashboardMetrics.unread_messages !== undefined
    );

    const now = Date.now();
    if (!isTest && (hasMetrics || now - lastFetchRef.current < 120000)) {
      return;
    }

    const runFallbackFetch = () => {
      if (!isMounted) return;
      if (!isTest && dashboardMetrics && (dashboardMetrics.total_orders !== undefined || dashboardMetrics.total_b2b_orders !== undefined)) {
        return;
      }
      lastFetchRef.current = Date.now();

      sellerApi.getOrders()
        .then((res) => {
          if (!isMounted) return;
          const raw = res?.data !== undefined ? res.data : res;
          const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
          setOrdersCount(list.length);
        })
        .catch(() => {});

      sellerApi.getB2BOrders()
        .then((res) => {
          if (!isMounted) return;
          const raw = res?.data !== undefined ? res.data : res;
          const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
          setB2bCount(list.length);
        })
        .catch(() => {});

      sellerApi.getReturns()
        .then((res) => {
          if (!isMounted) return;
          const raw = res?.data !== undefined ? res.data : res;
          const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
          setReturnsCount(list.length);
        })
        .catch(() => {});

      sellerApi.getThreads()
        .then((res) => {
          if (!isMounted) return;
          const list = res?.data?.data || res?.data || res || [];
          if (Array.isArray(list)) {
            const unreadTotal = list.reduce((acc, t) => acc + (Number(t.unread_count) || 0), 0);
            setMessagesCount(unreadTotal > 0 ? unreadTotal : list.length);
          }
        })
        .catch(() => {});
    };

    if (isTest) {
      runFallbackFetch();
      return () => {
        isMounted = false;
      };
    }

    // Delay fallback query by 4s to allow SellerContext dashboardMetrics to load first without redundant calls
    const timer = setTimeout(runFallbackFetch, 4000);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [dashboardMetrics]);

  const completedCount = [1, 2, 3, 4, 5].filter((s) => Boolean(kycSteps?.[`step${s}`])).length;
  const rawKycStatus = String(profile?.kyc_status || 'DRAFT').trim().toUpperCase();
  const kycStatus = isKycApproved ? 'APPROVED' : isKycRejected ? 'REJECTED' : rawKycStatus;
  const canAccessTracker = Boolean(isCriticalSetupDone || isApplicationSubmitted || isKycApproved || isKycRejected);

  // Dynamic Verification Badge Config
  let statusMeta = {
    label: 'Unverified • KYC Required',
    cardClass: 'from-rose-50 to-amber-50 border-rose-200',
    avatarClass: 'bg-rose-600',
    titleClass: 'text-rose-950',
    subClass: 'text-rose-700',
    dotClass: 'bg-rose-500 animate-pulse'
  };

  if (isKycApproved) {
    statusMeta = {
      label: 'Verified Merchant',
      cardClass: 'from-emerald-50 to-teal-50 border-emerald-100',
      avatarClass: 'bg-emerald-600',
      titleClass: 'text-emerald-950',
      subClass: 'text-emerald-700',
      dotClass: 'bg-emerald-500 animate-pulse'
    };
  } else if (isKycRejected || kycStatus === 'REJECTED') {
    statusMeta = {
      label: 'KYC Rejected',
      cardClass: 'from-rose-50 to-orange-50 border-rose-200',
      avatarClass: 'bg-rose-600',
      titleClass: 'text-rose-950',
      subClass: 'text-rose-700',
      dotClass: 'bg-rose-600 animate-pulse'
    };
  } else if (isCriticalSetupDone && profile?.submitted_at && !kycSteps?.step7) {
    statusMeta = {
      label: `Resubmit Needed (${completedCount}/5)`,
      cardClass: 'from-amber-50 to-orange-50 border-amber-300',
      avatarClass: 'bg-amber-600',
      titleClass: 'text-amber-950',
      subClass: 'text-amber-800',
      dotClass: 'bg-amber-500 animate-pulse'
    };
  } else if (isApplicationSubmitted) {
    statusMeta = {
      label: 'Pending Verification',
      cardClass: 'from-blue-50 to-indigo-50 border-blue-200',
      avatarClass: 'bg-blue-600',
      titleClass: 'text-blue-950',
      subClass: 'text-blue-700',
      dotClass: 'bg-blue-500 animate-pulse'
    };
  } else if (isCriticalSetupDone) {
    statusMeta = {
      label: `Draft KYC (${completedCount}/5)`,
      cardClass: 'from-amber-50 to-emerald-50 border-amber-200',
      avatarClass: 'bg-amber-600',
      titleClass: 'text-amber-950',
      subClass: 'text-amber-800',
      dotClass: 'bg-amber-500'
    };
  }

  const lockedClass = !isKycApproved
    ? 'opacity-40 pointer-events-none cursor-not-allowed select-none '
    : '';

  const trackerLockedClass = !canAccessTracker
    ? 'opacity-40 pointer-events-none cursor-not-allowed select-none '
    : '';

  const subNavClass = ({ isActive }) =>
    `${isActive && isKycApproved ? 'nav-on font-bold ' : 'text-gray-600 hover:bg-gray-100 '}w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center transition`;

  const navClass = ({ isActive }) =>
    `${lockedClass}${isActive && isKycApproved ? 'nav-on ' : 'text-gray-700 hover:bg-gray-100 '}w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 transition`;

  const onboardingNavClass = ({ isActive }) =>
    `${isActive ? 'nav-on ' : 'text-gray-700 hover:bg-gray-100 '}w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 transition`;

  const trackerNavClass = ({ isActive }) =>
    `${trackerLockedClass}${isActive && canAccessTracker ? 'nav-on ' : 'text-gray-700 hover:bg-gray-100 '}w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 transition`;

  const posClass = ({ isActive }) =>
    `${lockedClass}${isActive && isKycApproved ? 'nav-on font-bold ' : 'text-gray-700 hover:bg-indigo-50/70 hover:text-indigo-900 '}w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 transition`;

  const closeDrawer = () => {
    const drawer = document.getElementById('sellerDrawer');
    if (drawer) drawer.classList.remove('open');
    const overlay = document.getElementById('drawerOverlaySeller');
    if (overlay) overlay.classList.remove('open');
  };

  return (
    <aside id="sellerDrawer" className="mobile-seller-drawer lg:static lg:transform-none lg:w-64 lg:h-full lg:overflow-y-auto lg:border-r lg:border-gray-200/80 lg:bg-white lg:p-3.5 lg:shadow-none shrink-0 sidebar-scroll z-20">
      <div className="lg:hidden flex items-center justify-between pb-3 mb-2 border-b border-gray-100">
        <div className="font-extrabold text-base flex items-center gap-2 text-green-900">
          <div className="w-7 h-7 rounded-lg bg-green-700 text-white flex items-center justify-center text-sm">A</div> 
          ADAB Seller
        </div>
        <button 
          onClick={closeDrawer}
          className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 hover:bg-gray-200 transition"
          aria-label="Close navigation"
        >
          <i className="fa-solid fa-xmark"></i>
        </button>
      </div>

      <nav 
        onClick={(e) => {
          const anchor = e.target.closest('a');
          if (anchor) {
            const href = anchor.getAttribute('href') || '';
            const isOnboardingLink = href.startsWith('/onboarding');
            const isTrackerLink = href.startsWith('/regstatus');
            if (!isKycApproved) {
              if (isTrackerLink && !canAccessTracker) {
                e.preventDefault();
                return;
              }
              if (!isOnboardingLink && !isTrackerLink) {
                e.preventDefault();
                return;
              }
            }
            closeDrawer();
          }
        }}
        className="text-sm space-y-1"
      >
        {/* Dynamic Store Quick Profile Badge in Sidebar */}
        <div className={`p-2.5 mb-2 rounded-xl bg-gradient-to-r ${statusMeta.cardClass} border flex items-center gap-2.5`}>
          <div className={`w-8 h-8 rounded-lg ${statusMeta.avatarClass} text-white font-extrabold flex items-center justify-center text-xs shrink-0 shadow-sm`}>
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className={`font-extrabold text-xs ${statusMeta.titleClass} truncate`} id="sidebarStoreName">
              {storeName}
            </div>
            <div className={`text-[10px] ${statusMeta.subClass} font-semibold flex items-center gap-1`} id="sidebarVerifyBadge">
              <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`}></span> {statusMeta.label}
            </div>
          </div>
        </div>

        {!isKycApproved && !canAccessTracker && (
          <div className="p-2 mb-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900 flex items-start gap-2">
            <i className="fa-solid fa-lock text-amber-600 mt-0.5"></i>
            <span>Complete Critical Steps 1 &amp; 2 to unlock Application Tracker.</span>
          </div>
        )}

        {!isKycApproved && isKycRejected && (
          <div className="p-2 mb-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-900 flex items-start gap-2">
            <i className="fa-solid fa-circle-xmark text-rose-600 mt-0.5"></i>
            <span>KYC Rejected by Admin. Update &amp; resubmit Store KYC to unlock portal.</span>
          </div>
        )}

        {!isKycApproved && !isKycRejected && canAccessTracker && (
          <div className="p-2 mb-2 rounded-xl bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-900 flex items-start gap-2">
            <i className="fa-solid fa-shield-halved text-blue-600 mt-0.5"></i>
            <span>
              {isApplicationSubmitted
                ? 'Awaiting Admin KYC approval to unlock full store sidebar.'
                : 'Critical KYC saved! Submit in Application Tracker for Admin approval.'}
            </span>
          </div>
        )}

        {/* 1. MAIN */}
        <div className="nav-label" data-i18n="navHome">{t('navSectionMain', 'Main')}</div>
        <NavLink to="/" className={navClass}>
          <i className="fa-solid fa-house w-4 text-emerald-600"></i> <span data-i18n="navDashboard">{t('navDashboard', 'Dashboard')}</span>
          {!isKycApproved && <i className="fa-solid fa-lock ml-auto text-[10px] text-gray-400"></i>}
        </NavLink>
        <NavLink to="/pos" className={posClass}>
          <i className="fa-solid fa-cash-register w-4 text-indigo-600"></i> <span data-i18n="navPOS">{t('navPOS', 'Bill Counter (POS)')}</span>
          <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">Fast</span>
        </NavLink>
        <NavLink to="/onboarding" className={onboardingNavClass}>
          <i className="fa-solid fa-clipboard-check w-4 text-emerald-600"></i> <span>{t('navStoreKyc', 'Store KYC')}</span>
          <span className="ml-auto bg-emerald-100 text-emerald-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">
            {completedCount}/5
          </span>
        </NavLink>
        <NavLink to="/regstatus" className={trackerNavClass}>
          <i className="fa-solid fa-clock-rotate-left w-4 text-blue-600"></i> <span>{t('navTracker', 'Application Tracker')}</span>
          {canAccessTracker ? (
            <span id="navRegStatusDot" className={`ml-auto w-2 h-2 rounded-full ${statusMeta.dotClass}`}></span>
          ) : (
            <i className="fa-solid fa-lock ml-auto text-[10px] text-gray-400"></i>
          )}
        </NavLink>

        {/* 2. SELL & DISPATCH */}
        <div className="nav-label pt-2" data-i18n="navSell">{t('navSectionSell', 'Sell & Orders')}</div>
        <NavLink to="/orders" className={navClass}>
          <i className="fa-solid fa-bag-shopping w-4 text-emerald-600"></i> <span data-i18n="navAppOrders">{t('navAppOrders', 'App Orders')}</span>
          <span id="navOrdersBadge" className="ml-auto bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{ordersCount}</span>
        </NavLink>
        <NavLink to="/partner" className={navClass}>
          <i className="fa-solid fa-store w-4 text-orange-600"></i> <span data-i18n="navStoreOrders">{t('navStoreOrders', 'B2B Store Orders')}</span>
          <span id="navB2BBadge" className="ml-auto bg-orange-100 text-orange-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{b2bCount}</span>
        </NavLink>
        <NavLink to="/products" className={navClass}>
          <i className="fa-solid fa-boxes-stacked w-4 text-purple-600"></i> <span data-i18n="navMyProducts">{t('navMyProducts', 'My Products Catalog')}</span>
        </NavLink>
        <NavLink to="/returns" className={navClass}>
          <i className="fa-solid fa-rotate-left w-4 text-rose-500"></i> <span data-i18n="navReturns">{t('navReturns', 'Returns & Refunds')}</span>
          <span id="navReturnsBadge" className="ml-auto bg-rose-100 text-rose-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{returnsCount}</span>
        </NavLink>

        {/* 3. BUY STOCK & CATALOG */}
        <div className="nav-label pt-2" data-i18n="navBuy">{t('navSectionBuy', 'Buy & Restock')}</div>
        <NavLink to="/mastersearch" className={navClass}>
          <i className="fa-solid fa-magnifying-glass w-4 text-blue-600"></i> <span data-i18n="navMasterSearch">{t('navMasterSearch', 'Search & Buy')}</span>
        </NavLink>
        <NavLink to="/buy" className={navClass}>
          <i className="fa-solid fa-map-pin w-4 text-teal-600"></i> <span data-i18n="navBuyNearby">{t('navBuyNearby', 'Nearby Kiranas')}</span>
        </NavLink>
        <NavLink to="/catalog" className={navClass}>
          <i className="fa-solid fa-book-open w-4 text-indigo-600"></i> <span data-i18n="navMasterCat">{t('navMasterCat', 'National FMCG Catalog')}</span>
        </NavLink>
        <NavLink to="/partnerbrands" className={navClass}>
          <i className="fa-solid fa-handshake w-4 text-amber-600"></i> <span data-i18n="navPartnerPack">{t('navPartnerPack', 'Other Store Brands')}</span>
        </NavLink>
        <NavLink to="/recommendations" className={navClass}>
          <i className="fa-solid fa-wand-magic-sparkles w-4 text-purple-600"></i> <span>{t('navSmartRestock', 'Smart AI Restock')}</span>
          <span className="ml-auto bg-purple-100 text-purple-800 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">AI</span>
        </NavLink>
        <NavLink to="/buycart" className={navClass}>
          <i className="fa-solid fa-cart-shopping w-4 text-blue-600"></i> <span>{t('navPurchaseCart', 'Purchase Cart')}</span>
          <span id="navBuyCartBadge" className="ml-auto bg-blue-600 text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">{buyCartCount}</span>
        </NavLink>

        {/* 4. FINANCIALS & PAYMENTS */}
        <div className="nav-label pt-2" data-i18n="navMoney">{t('navSectionFinance', 'Finance & Credit')}</div>
        <NavLink to="/finance" className={navClass}>
          <i className="fa-solid fa-wallet w-4 text-emerald-600"></i> <span data-i18n="navMoneyCredit">{t('navMoneyCredit', 'Bank Payouts & Money')}</span>
        </NavLink>
        <NavLink to="/credit-apply" className={navClass}>
          <i className="fa-solid fa-building-columns w-4 text-purple-600"></i> <span>{t('navBankCreditLines', 'Bank Credit Lines')}</span>
          <span className="ml-auto text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-800">0% Int</span>
        </NavLink>
        <NavLink to="/creditterms" className={navClass}>
          <i className="fa-solid fa-handshake-angle w-4 text-teal-600"></i> <span>{t('navStoreCreditRules', 'Store Credit Rules')}</span>
        </NavLink>
        <NavLink to="/points" className={navClass}>
          <i className="fa-solid fa-star w-4 text-amber-500"></i> <span data-i18n="navPoints">{t('navPoints', 'Reward Points')}</span>
        </NavLink>
        <NavLink to="/marketing" className={navClass}>
          <i className="fa-solid fa-ticket w-4 text-rose-500"></i> <span>{t('navMarketing', 'Coupons & Promos')}</span>
        </NavLink>
        <NavLink to="/pricing" className={navClass}>
          <i className="fa-solid fa-tags w-4 text-purple-600"></i> <span>{t('navPricing', 'Pricing Schedules')}</span>
        </NavLink>

        {/* 5. LOGISTICS & OPERATIONS */}
        <div className="nav-label pt-2" data-i18n="navMore">{t('navSectionOperations', 'Operations')}</div>
        <NavLink to="/delivery" className={navClass}>
          <i className="fa-solid fa-motorcycle w-4 text-emerald-600"></i> <span data-i18n="navDelivery">{t('navDelivery', 'Delivery Fleet')}</span>
        </NavLink>
        <NavLink to="/freight" className={navClass}>
          <i className="fa-solid fa-truck-ramp-box w-4 text-amber-600"></i> <span>{t('navFreight', 'Freight & Logistics')}</span>
        </NavLink>
        <NavLink to="/messages" className={navClass}>
          <i className="fa-solid fa-comments w-4 text-indigo-600"></i> <span data-i18n="navMessages">{t('navMessages', 'Store Messages')}</span>
          <span id="navMessagesBadge" className="ml-auto bg-indigo-100 text-indigo-800 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{messagesCount}</span>
        </NavLink>
        <NavLink to="/recommendations" className={navClass}>
          <i className="fa-solid fa-wand-magic-sparkles w-4 text-purple-600"></i> <span data-i18n="navRecommend">{t('navRecommend', 'AI Insights')}</span>
        </NavLink>
        <NavLink to="/reports" className={navClass}>
          <i className="fa-solid fa-chart-line w-4 text-teal-600"></i> <span data-i18n="navReports">{t('navReports', 'Sales Reports')}</span>
        </NavLink>
        <NavLink to="/settings" className={navClass}>
          <i className="fa-solid fa-gear w-4 text-gray-500"></i> <span data-i18n="navSettings">{t('navSettings', 'Store Settings')}</span>
        </NavLink>
        <button
          type="button"
          onClick={() => {
            closeDrawer();
            setShowSignOutModal(true);
          }}
          className="text-rose-600 hover:bg-rose-50 w-full text-left px-3 py-2 rounded-xl flex items-center gap-2.5 transition font-bold cursor-pointer"
        >
          <i className="fa-solid fa-right-from-bracket w-4 text-rose-500"></i> <span>{t('navSignOut', 'Sign Out')}</span>
        </button>

        {/* 6. EXPANDABLE MORE UTILITIES */}
        <details className={`mt-2 px-1 border-t border-gray-100 pt-1.5 ${lockedClass}`}>
          <summary className="text-xs font-extrabold text-gray-400 hover:text-gray-700 cursor-pointer py-1 flex items-center justify-between" data-i18n="navShowMore">
            <span>{t('navMoreUtilities', 'More Utilities')}</span> <i className="fa-solid fa-chevron-down text-[10px]"></i>
          </summary>
          <div className="space-y-0.5 mt-1">
            <NavLink to="/orders" onClick={closeDrawer} className={subNavClass}>{t('navOrderHistory', 'Order History Archive')}</NavLink>
            <NavLink to="/reports" onClick={closeDrawer} className={subNavClass}>{t('navCustomerReviews', 'Customer Ratings & Reviews')}</NavLink>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                setShowSupportModal(true);
              }}
              className="text-gray-600 hover:bg-gray-100 w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center cursor-pointer transition"
            >
              {t('navHelpSupport', 'Help & Support')}
            </button>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                setShowFaqModal(true);
              }}
              className="text-gray-600 hover:bg-gray-100 w-full text-left px-3 py-1.5 rounded-lg text-xs flex items-center cursor-pointer transition"
            >
              {t('navMerchantFaq', 'Merchant FAQ')}
            </button>
            <NavLink to="/delivery" onClick={closeDrawer} className={subNavClass}>{t('navDriverManagement', 'Driver Management')}</NavLink>
            <NavLink to="/partner" onClick={closeDrawer} className={subNavClass}>{t('navExportIec', 'Export & IEC Trade')}</NavLink>
            <NavLink to="/onboarding?step=4" onClick={closeDrawer} className={subNavClass}>{t('navCertificatesFssai', 'Certificates & FSSAI')}</NavLink>
            <NavLink to="/regstatus" onClick={closeDrawer} className={subNavClass}>{t('navStoreHealth', 'Store Health & Audits')}</NavLink>
            <NavLink to="/settings" onClick={closeDrawer} className={subNavClass}>{t('navNotificationsLog', 'Notifications Log')}</NavLink>
          </div>
        </details>
      </nav>

      {/* SIGN OUT CONFIRMATION MODAL */}
      {showSignOutModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowSignOutModal(false)}
          >
            <div
              className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-sm w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 text-lg">
                  <i className="fa-solid fa-right-from-bracket"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base font-extrabold text-gray-900">
                    {t('signOutModalTitle', 'Sign Out of Store Portal?')}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                    {t('signOutModalDesc', 'Are you sure you want to sign out of {storeName}? You can sign back in anytime with your mobile number and PIN.', { storeName })}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowSignOutModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-extrabold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  {t('signOutCancel', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSignOutModal(false);
                    if (logout) logout();
                    navigate('/login', { replace: true });
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fa-solid fa-right-from-bracket"></i>
                  <span>{t('signOutConfirm', 'Yes, Sign Out')}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* SUPPORT HELPLINE MODAL */}
      {showSupportModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowSupportModal(false)}
          >
            <div
              className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center text-lg">
                    <i className="fa-solid fa-headset"></i>
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-gray-900">ADAB Merchant Support</h3>
                    <p className="text-xs text-gray-400">Dedicated Priority Desk for Retailers</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSupportModal(false)}
                  className="w-8 h-8 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <i className="fa-solid fa-phone text-blue-600 text-base"></i>
                    <div>
                      <div className="font-bold text-gray-900">Toll-Free Merchant Helpline</div>
                      <div className="text-gray-500 font-mono text-[11px]">1800-889-2322 (Toll Free)</div>
                    </div>
                  </div>
                  <a href="tel:18008892322" className="btn-primary !py-1 !px-2.5 !text-[11px]">
                    Call Now
                  </a>
                </div>

                <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <i className="fa-brands fa-whatsapp text-emerald-600 text-base"></i>
                    <div>
                      <div className="font-bold text-gray-900">WhatsApp Dispatch Desk</div>
                      <div className="text-gray-500 font-mono text-[11px]">+91 98765 43210</div>
                    </div>
                  </div>
                  <a
                    href="https://wa.me/919876543210"
                    target="_blank"
                    rel="noreferrer"
                    className="btn-soft !text-emerald-700 !bg-emerald-100 hover:!bg-emerald-200 !py-1 !px-2.5 !text-[11px]"
                  >
                    Chat
                  </a>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="flex items-center gap-2.5">
                    <i className="fa-solid fa-envelope text-gray-500 text-base"></i>
                    <div>
                      <div className="font-bold text-gray-900">Email Grievance Desk</div>
                      <div className="text-gray-500 font-mono text-[11px]">merchant-care@adab.in</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 text-[11px] text-gray-400 flex items-center gap-1.5">
                  <i className="fa-solid fa-clock"></i>
                  <span>Operating Hours: Monday – Saturday (9:00 AM – 9:00 PM IST)</span>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowSupportModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MERCHANT FAQ MODAL */}
      {showFaqModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-gray-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowFaqModal(false)}
          >
            <div
              className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-lg w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[85vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center text-lg">
                    <i className="fa-solid fa-circle-question"></i>
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-gray-900">Merchant FAQ</h3>
                    <p className="text-xs text-gray-400">Frequently Asked Operational Questions</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFaqModal(false)}
                  className="w-8 h-8 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>

              <div className="space-y-3 text-xs overflow-y-auto pr-1">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80">
                  <div className="font-extrabold text-gray-900 flex items-center gap-2">
                    <i className="fa-solid fa-money-bill-transfer text-emerald-600"></i>
                    <span>How and when do payout settlements occur?</span>
                  </div>
                  <p className="mt-1.5 text-gray-600 leading-relaxed">
                    Settlements are processed automatically on a T+1 business day cycle. Funds are credited directly to your registered bank account verified under Onboarding Step 3.
                  </p>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80">
                  <div className="font-extrabold text-gray-900 flex items-center gap-2">
                    <i className="fa-solid fa-rotate-left text-amber-600"></i>
                    <span>How are customer returns handled?</span>
                  </div>
                  <p className="mt-1.5 text-gray-600 leading-relaxed">
                    Returned items appear in your Returns queue. Once accepted, you can choose to restore units directly back to your live stock inventory with a single click.
                  </p>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80">
                  <div className="font-extrabold text-gray-900 flex items-center gap-2">
                    <i className="fa-solid fa-certificate text-blue-600"></i>
                    <span>Why do I need FSSAI and GST certificates?</span>
                  </div>
                  <p className="mt-1.5 text-gray-600 leading-relaxed">
                    FSSAI is mandatory for food and grocery items to comply with national safety regulations. GST is required for B2B tax invoicing and input credit claims.
                  </p>
                </div>

                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200/80">
                  <div className="font-extrabold text-gray-900 flex items-center gap-2">
                    <i className="fa-solid fa-cash-register text-indigo-600"></i>
                    <span>Can I bill walk-in customers offline?</span>
                  </div>
                  <p className="mt-1.5 text-gray-600 leading-relaxed">
                    Yes! The Bill Counter (POS) tab enables you to generate instant printed receipts and calculate taxes for walk-in store customers while keeping inventory synced.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100 flex justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFaqModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

    </aside>
  );
}
