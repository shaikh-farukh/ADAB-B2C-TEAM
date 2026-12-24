import { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  ChevronDown,
  Search,
  Clock,
  Flame,
  X,
  Heart,
  ShoppingBag,
  User,
  LogIn,
  LogOut,
  LayoutDashboard,
  Package,
  RotateCcw,
  Star,
  Wallet,
  Tag,
  CreditCard,
  ShieldCheck,
  Bell,
  MessageSquare,
  Headphones,
  Store,
} from 'lucide-react';
import { DELIVERY_ETA, formatPrice } from '../../constants/branding';
import BrandLogo from '../BrandLogo';
import CategoryBar from './CategoryBar';

/**
 * Production ADAB Header Shell — Vibrant Brand Identity
 * - Desktop (>=900px): Rich emerald gradient primary bar with crisp white logo plate,
 *   location & ETA glass pill, glowing white search bar, Wishlist, Flipkart-style
 *   Login / Account dropdown, vibrant orange Cart CTA + white CategoryBar.
 * - Mobile (<900px): Compact 2-row emerald header engineered for zero overflow at 360px & 390px.
 */
export default function SiteHeader({
  activeTab = 'home',
  isAuthPage = false,
  currentUser = null,
  selectedAddress = null,
  guestLocation = null,
  failedAvatarUrl = null,
  onAvatarError,
  searchQuery = '',
  onSearchChange,
  onSearchSubmit,
  onSearchClear,
  suggestions = [],
  suggestionsLoading = false,
  suggestionsError = null,
  suggestionsLoaded = false,
  showSuggestions = false,
  onShowSuggestions,
  recentSearches = [],
  trendingSearches = [],
  onRemoveRecentSearch,
  onClearRecentSearches,
  onSelectSuggestion,
  onRetrySuggestions,
  wishlistCount = 0,
  cartItemCount = 0,
  cartTotal = 0,
  ordersCount = 0,
  points = 0,
  walletBalance = 0,
  unreadNotifications = 0,
  onOpenLocation,
  onNavigate,
  onLoginClick,
  onSignUpClick,
  onLogout,
  onSellClick,
}) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const closeMenuTimerRef = useRef(null);
  const menuContainerRef = useRef(null);

  const openAccountMenu = () => {
    if (closeMenuTimerRef.current) {
      clearTimeout(closeMenuTimerRef.current);
      closeMenuTimerRef.current = null;
    }
    setAccountMenuOpen(true);
  };

  const scheduleCloseAccountMenu = () => {
    if (closeMenuTimerRef.current) {
      clearTimeout(closeMenuTimerRef.current);
    }
    closeMenuTimerRef.current = setTimeout(() => {
      setAccountMenuOpen(false);
      closeMenuTimerRef.current = null;
    }, 140);
  };

  useEffect(() => {
    return () => {
      if (closeMenuTimerRef.current) {
        clearTimeout(closeMenuTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [accountMenuOpen]);

  const handleMenuNavigate = (tab, stateObj) => {
    setAccountMenuOpen(false);
    if (onNavigate) {
      onNavigate(tab, stateObj ? { state: stateObj } : undefined);
    }
  };

  const accountMenuGroups = [
    {
      label: 'Orders & Shopping',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard Overview',
          icon: LayoutDashboard,
          onClick: () => handleMenuNavigate('account', { view: 'dashboard', fromAccount: true }),
        },
        {
          id: 'orders',
          label: 'My Orders',
          icon: Package,
          badge: currentUser && ordersCount > 0 ? String(ordersCount) : null,
          badgeClass: 'bg-blue-50 text-blue-700',
          onClick: () => handleMenuNavigate('orders', { fromAccount: true }),
        },
        {
          id: 'wishlist',
          label: 'Wishlist',
          icon: Heart,
          badge: currentUser && wishlistCount > 0 ? String(wishlistCount) : null,
          badgeClass: 'bg-rose-50 text-rose-600',
          onClick: () => handleMenuNavigate('wishlist', { fromAccount: true }),
        },
        {
          id: 'returns',
          label: 'Returns & Refunds',
          icon: RotateCcw,
          onClick: () => handleMenuNavigate('returns', { fromAccount: true }),
        },
      ],
    },
    {
      label: 'Wallet & Rewards',
      items: [
        {
          id: 'points',
          label: 'ADAB Rewards',
          icon: Star,
          badge: currentUser && Number(points) > 0 ? `${Number(points).toLocaleString('en-IN')} pts` : null,
          badgeClass: 'bg-amber-50 text-amber-800',
          onClick: () => handleMenuNavigate('points', { fromAccount: true }),
        },
        {
          id: 'wallet',
          label: 'ADAB Wallet',
          icon: Wallet,
          badge: currentUser && Number(walletBalance) > 0 ? formatPrice(walletBalance) : null,
          badgeClass: 'bg-brand-50 text-brand-700',
          onClick: () => handleMenuNavigate('account', { view: 'wallet', fromAccount: true }),
        },
        {
          id: 'offers',
          label: 'Coupons & Offers',
          icon: Tag,
          onClick: () => handleMenuNavigate('offers', { fromAccount: true }),
        },
        {
          id: 'payments',
          label: 'Payment Methods',
          icon: CreditCard,
          onClick: () => handleMenuNavigate('account', { view: 'payments', fromAccount: true }),
        },
      ],
    },
    {
      label: 'Account Settings',
      items: [
        {
          id: 'addresses',
          label: 'Delivery Addresses',
          icon: MapPin,
          onClick: () => handleMenuNavigate('account', { view: 'addresses', fromAccount: true }),
        },
        {
          id: 'profile',
          label: 'Profile & Security',
          icon: ShieldCheck,
          onClick: () => handleMenuNavigate('account', { view: 'profile', fromAccount: true }),
        },
        {
          id: 'notifications',
          label: 'Notifications',
          icon: Bell,
          badge: currentUser && unreadNotifications > 0 ? String(unreadNotifications) : null,
          badgeClass: 'bg-rose-50 text-rose-600',
          onClick: () => handleMenuNavigate('notifications', { fromAccount: true }),
        },
      ],
    },
    {
      label: 'Support & Partners',
      items: [
        {
          id: 'reviews',
          label: 'My Reviews',
          icon: MessageSquare,
          onClick: () => handleMenuNavigate('reviews', { fromAccount: true }),
        },
        {
          id: 'help',
          label: 'Help & Support',
          icon: Headphones,
          onClick: () => handleMenuNavigate('help', { fromAccount: true }),
        },
        {
          id: 'sell',
          label: 'Sell on ADAB',
          icon: Store,
          badge: 'Partner',
          badgeClass: 'bg-brand-50 text-brand-700',
          onClick: () => {
            setAccountMenuOpen(false);
            if (onSellClick) onSellClick();
          },
        },
      ],
    },
  ];
  const locationPrimary = currentUser && selectedAddress
    ? `${selectedAddress.label || selectedAddress.type || 'Home'} · ${(selectedAddress.address_line || selectedAddress.address || selectedAddress.area_name || selectedAddress.building_name || selectedAddress.city || 'Saved Address').split(',')[0]}`
    : guestLocation?.city
    ? `${guestLocation.city}${guestLocation.pincode ? ` ${guestLocation.pincode}` : ''}`
    : 'Set location';

  const avatarUrl =
    currentUser?.profile_picture_url ||
    currentUser?.avatar_url ||
    currentUser?.avatar ||
    null;
  const showAvatarImg = Boolean(avatarUrl) && failedAvatarUrl !== avatarUrl;
  const userInitial = (currentUser?.name || currentUser?.full_name || currentUser?.email || 'U')
    .charAt(0)
    .toUpperCase();

  const renderSuggestionsDropdown = () => {
    if (!showSuggestions) return null;

    const trimmedQuery = searchQuery.trim().toLowerCase();
    const matchingRecent = trimmedQuery
      ? recentSearches.filter((item) => item.toLowerCase().includes(trimmedQuery))
      : recentSearches;

    const hasSuggestionsContent =
      suggestionsLoading ||
      suggestionsError ||
      (suggestionsLoaded && suggestions.length > 0);
    const hasRecentContent = matchingRecent.length > 0;
    const showTrending = !trimmedQuery && trendingSearches.length > 0;

    if (!hasSuggestionsContent && !hasRecentContent && !showTrending) {
      return null;
    }

    return (
      <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl z-60 overflow-hidden text-slate-800">
        {hasRecentContent && (
          <div className={hasSuggestionsContent || showTrending ? 'border-b border-slate-100' : ''}>
            <div className="flex items-center justify-between px-4 pt-2.5 pb-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Recent searches
              </span>
              {onClearRecentSearches && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onClearRecentSearches();
                  }}
                  className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
            {matchingRecent.map((term) => (
              <div
                key={`recent-${term}`}
                className="flex items-center gap-1 pr-2 hover:bg-brand-50 transition-colors"
              >
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectSuggestion(term);
                  }}
                  className="flex-1 min-w-0 text-left px-4 py-2.5 cursor-pointer text-sm font-medium text-slate-700 flex items-center gap-2.5"
                >
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{term}</span>
                </button>
                {onRemoveRecentSearch && (
                  <button
                    type="button"
                    aria-label={`Remove ${term} from recent searches`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onRemoveRecentSearch(term);
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {showTrending && (
          <div className="px-4 py-3">
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-accent-600 mb-2">
              <Flame className="w-3.5 h-3.5 fill-accent-500 text-accent-500" aria-hidden="true" />
              <span>Trending searches</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {trendingSearches.map((term) => (
                <button
                  key={`trending-${term}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelectSuggestion(term);
                  }}
                  className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-brand-50 text-slate-700 hover:text-brand-800 border border-slate-200 hover:border-brand-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}

        {suggestionsLoading ? (
          <div className="px-4 py-3 text-sm text-slate-500">Searching suggestions...</div>
        ) : suggestionsError ? (
          <div className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
            <span className="text-danger font-medium">{suggestionsError}</span>
            <button
              type="button"
              disabled={suggestionsLoading}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onRetrySuggestions}
              className="px-3 py-1 rounded-lg bg-brand-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        ) : suggestionsLoaded && suggestions.length > 0 ? (
          suggestions.map((suggestion, idx) => (
            <button
              key={`${suggestion}-${idx}`}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectSuggestion(suggestion);
              }}
              className="w-full text-left px-4 py-2.5 hover:bg-brand-50 cursor-pointer text-sm font-medium text-slate-700 flex items-center gap-2.5 transition-colors border-b border-slate-50 last:border-0"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              <span className="truncate">{suggestion}</span>
            </button>
          ))
        ) : null}
      </div>
    );
  };

  const showMobileSearch = activeTab === 'home' || isAuthPage;

  return (
    <header
      id="siteNav"
      className="site-nav sticky top-0 z-40 w-full shadow-md"
    >
      {/* ==================== DESKTOP HEADER (>= 900px) ==================== */}
      <div className="hidden min-[900px]:block adab-header-gradient">
        <div className="site-nav-inner w-full max-w-full mx-auto px-5 xl:px-7 2xl:px-8 h-16 flex items-center gap-4">
          {/* Brand Logo on clean white rounded plate so ADAB colors pop */}
          <button
            type="button"
            className="site-logo shrink-0 cursor-pointer flex items-center focus:outline-none"
            onClick={() => onNavigate('home')}
            aria-label="ADAB Home"
          >
            <BrandLogo
              variant="onDark"
              imgClassName="h-8 w-auto"
              plateClassName="px-2.5 py-1 rounded-xl bg-white shadow-sm"
            />
          </button>

          {/* Location & Single ETA Glass Pill */}
          <button
            type="button"
            onClick={onOpenLocation}
            aria-label={`Delivery location: ${locationPrimary}. Delivery in ${DELIVERY_ETA}. Change location`}
            className="flex items-center gap-2.5 pl-2.5 pr-3.5 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 transition-colors cursor-pointer shrink-0 min-w-[215px] max-w-[280px] overflow-hidden text-left text-white"
          >
            <span className="w-8 h-8 rounded-lg bg-white/15 text-amber-300 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 overflow-hidden">
              <span className="block text-[11px] font-bold text-amber-200 leading-tight whitespace-nowrap truncate">
                Delivery in {DELIVERY_ETA}
              </span>
              <span className="flex items-center gap-1 text-xs font-semibold text-white leading-tight min-w-0">
                <span className="truncate">{locationPrimary}</span>
                <ChevronDown className="w-3.5 h-3.5 text-white/75 shrink-0" aria-hidden="true" />
              </span>
            </span>
          </button>

          {/* Glowing Pure-White Persistent Search Bar */}
          <form onSubmit={onSearchSubmit} className="relative flex-1 min-w-0" role="search">
            <label htmlFor="global-search-input" className="sr-only">
              Search groceries, staples, and local stores
            </label>
            <div className="flex items-center gap-2 h-11 pl-3.5 pr-1.5 rounded-2xl bg-white shadow-sm focus-within:ring-3 focus-within:ring-amber-300/60 transition-all">
              <Search className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
              <input
                type="search"
                id="global-search-input"
                name="global_search"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                aria-autocomplete="list"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => {
                  if (suggestions.length > 0 || recentSearches.length > 0 || trendingSearches.length > 0) {
                    onShowSuggestions(true);
                  }
                }}
                onBlur={() => setTimeout(() => onShowSuggestions(false), 200)}
                placeholder="Search fresh vegetables, milk, atta, snacks..."
                className="w-full bg-transparent border-none text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={onSearchClear}
                  aria-label="Clear search"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                className="h-8 px-4 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                Search
              </button>
            </div>
            {renderSuggestionsDropdown()}
          </form>

          {/* Right Actions: Wishlist, Account/Login, Vibrant Orange Cart CTA */}
          <div className="site-actions flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('wishlist')}
              aria-label={wishlistCount > 0 ? `Wishlist (${wishlistCount} saved)` : 'Wishlist'}
              className={`relative inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                activeTab === 'wishlist'
                  ? 'bg-white text-brand-800 border-white'
                  : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
              }`}
            >
              <Heart className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Wishlist</span>
              {wishlistCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-accent-500 text-white text-[9px] font-bold flex items-center justify-center leading-none shadow-xs">
                  {wishlistCount > 99 ? '99+' : wishlistCount}
                </span>
              )}
            </button>

            {/* Flipkart-style Login / Account Dropdown */}
            <div
              ref={menuContainerRef}
              className="relative"
              onMouseEnter={openAccountMenu}
              onMouseLeave={scheduleCloseAccountMenu}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                  scheduleCloseAccountMenu();
                }
              }}
            >
              {currentUser ? (
                <button
                  type="button"
                  id="navAuth"
                  aria-label="My account"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  onFocus={openAccountMenu}
                  onClick={() => {
                    setAccountMenuOpen(false);
                    onNavigate('account');
                  }}
                  className={`inline-flex items-center gap-2 h-10 pl-1.5 pr-2.5 rounded-xl border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'account' || accountMenuOpen
                      ? 'bg-white text-brand-900 border-white shadow-xs'
                      : 'bg-white/12 hover:bg-white/20 text-white border-white/20'
                  }`}
                >
                  {showAvatarImg ? (
                    <img
                      src={avatarUrl}
                      alt={currentUser.name || 'Account'}
                      onError={onAvatarError}
                      className="w-7 h-7 rounded-full object-cover border border-white/50 shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center justify-center shrink-0">
                      {userInitial}
                    </span>
                  )}
                  <span className="max-w-[96px] truncate">
                    {(currentUser.name || currentUser.full_name || 'Account').split(' ')[0]}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                      accountMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  id="navAuth"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  onFocus={openAccountMenu}
                  onClick={() => {
                    setAccountMenuOpen(false);
                    if (onLoginClick) onLoginClick();
                  }}
                  className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shadow-xs ${
                    accountMenuOpen
                      ? 'bg-brand-50 text-brand-900 ring-2 ring-amber-300/60'
                      : 'bg-white hover:bg-brand-50 text-brand-900'
                  }`}
                >
                  <LogIn className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
                  <span>Login</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-brand-700 shrink-0 transition-transform duration-200 ${
                      accountMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 top-full pt-2 w-72 z-70"
                >
                  <div className="relative bg-white rounded-2xl border border-slate-200/90 shadow-2xl overflow-visible text-slate-800">
                    {/* Top Pointer Caret aligned under Login button */}
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 right-10 w-3 h-3 bg-slate-50 border-l border-t border-slate-200/90 rotate-45 z-10"
                    />

                    {/* Header: Guest "New customer? Sign Up" OR Signed-in User Greeting */}
                    {currentUser ? (
                      <div className="relative px-3.5 py-2.5 bg-brand-50/80 rounded-t-2xl border-b border-slate-100 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">
                            {currentUser.name || currentUser.full_name || 'Customer'}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {currentUser.email || currentUser.phone || 'ADAB Member'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleMenuNavigate('account', { view: 'profile', fromAccount: true })}
                          className="text-[11px] font-bold text-brand-700 hover:text-brand-800 hover:underline shrink-0 cursor-pointer"
                        >
                          Profile
                        </button>
                      </div>
                    ) : (
                      <div className="relative px-3.5 py-2.5 bg-slate-50 rounded-t-2xl border-b border-slate-200/70 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600">New customer?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            if (onSignUpClick) onSignUpClick();
                            else if (onNavigate) onNavigate('signup');
                          }}
                          className="text-xs font-extrabold text-brand-700 hover:text-brand-800 hover:underline cursor-pointer"
                        >
                          Sign Up
                        </button>
                      </div>
                    )}

                    {/* All Account Page Destinations — compact so all 14 items fit without scrolling on 900px */}
                    <div className="max-h-[calc(100vh-110px)] overflow-y-auto py-1 divide-y divide-slate-100 rounded-b-2xl">
                      {accountMenuGroups.map((group) => (
                        <div key={group.label} className="py-1 px-1.5">
                          <div className="px-2.5 pt-0.5 pb-0.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                            {group.label}
                          </div>
                          {group.items.map((item) => {
                            const ItemIcon = item.icon;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                role="menuitem"
                                onClick={item.onClick}
                                className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-[12px] font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-900 transition-colors cursor-pointer group"
                              >
                                <ItemIcon
                                  className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-700 shrink-0 transition-colors"
                                  aria-hidden="true"
                                />
                                <span className="flex-1 truncate">{item.label}</span>
                                {item.badge && (
                                  <span
                                    className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shrink-0 tabular-nums ${item.badgeClass}`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ))}

                      {currentUser && onLogout && (
                        <div className="py-1 px-1.5">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onLogout();
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left text-[12px] font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Sign Out</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('cart')}
              aria-label={`Cart: ${cartItemCount} items, ${formatPrice(cartTotal)}`}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-accent-500 hover:bg-accent-600 text-white text-sm font-bold shadow-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="relative flex items-center">
                <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                {cartItemCount > 0 && (
                  <span className="ml-1.5 text-[11px] font-extrabold bg-white text-accent-600 px-1.5 py-0.5 rounded-md leading-none tabular-nums">
                    {cartItemCount}
                  </span>
                )}
              </span>
              <span className="tabular-nums">
                {cartItemCount > 0 ? formatPrice(cartTotal) : 'Cart'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Crisp White Secondary Navigation Row (includes active Home tab!) */}
      <CategoryBar activeTab={activeTab} onNavigate={onNavigate} />

      {/* ==================== MOBILE HEADER (< 900px) ==================== */}
      <div className="min-[900px]:hidden adab-header-gradient w-full">
        <div className="flex items-center justify-between gap-2 px-3 h-14 w-full min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="ADAB Home"
            className="shrink-0 cursor-pointer flex items-center"
          >
            <BrandLogo
              variant="onDark"
              imgClassName="h-6.5 w-auto"
              plateClassName="px-2 py-1 rounded-lg bg-white shadow-xs"
            />
          </button>

          {/* Compact Location + ETA Glass Pill (truncates safely at 360px) */}
          <button
            type="button"
            onClick={onOpenLocation}
            aria-label={`Delivery location: ${locationPrimary}. Change location`}
            className="flex-1 min-w-0 flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/12 border border-white/20 text-left cursor-pointer min-h-[38px] text-white"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold text-amber-200 leading-none truncate">
                {DELIVERY_ETA}
              </span>
              <span className="flex items-center gap-0.5 text-[11px] font-semibold text-white leading-tight min-w-0">
                <span className="truncate">{locationPrimary}</span>
                <ChevronDown className="w-3 h-3 text-white/75 shrink-0" aria-hidden="true" />
              </span>
            </span>
          </button>

          {/* Compact Cart (vibrant orange) & Account Action (zero overflow at 360px) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('cart')}
              aria-label={`Cart: ${cartItemCount} items`}
              className="relative w-10 h-10 rounded-xl bg-accent-500 text-white flex items-center justify-center cursor-pointer shrink-0 shadow-xs"
            >
              <ShoppingBag className="w-4.5 h-4.5" aria-hidden="true" />
              {cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-white text-accent-600 text-[9px] font-extrabold flex items-center justify-center leading-none tabular-nums shadow-xs">
                  {cartItemCount > 99 ? '99+' : cartItemCount}
                </span>
              )}
            </button>
            {!currentUser && (
              <button
                type="button"
                onClick={onLoginClick}
                aria-label="Log in"
                className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <User className="w-4.5 h-4.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Mobile Persistent White Search Bar (Home) */}
        {showMobileSearch && (
          <div className="px-3 pb-3 w-full">
            <form onSubmit={onSearchSubmit} className="relative w-full" role="search">
              <label htmlFor="mobile-global-search-input" className="sr-only">
                Search groceries, staples, and local stores
              </label>
              <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-white shadow-sm focus-within:ring-2 focus-within:ring-amber-300/70">
                <Search className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  id="mobile-global-search-input"
                  name="mobile_global_search"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-autocomplete="list"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length > 0 || recentSearches.length > 0 || trendingSearches.length > 0) {
                      onShowSuggestions(true);
                    }
                  }}
                  onBlur={() => setTimeout(() => onShowSuggestions(false), 200)}
                  placeholder="Search vegetables, milk, atta..."
                  className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={onSearchClear}
                    aria-label="Clear search"
                    className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              {renderSuggestionsDropdown()}
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
