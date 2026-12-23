import { MapPin, ChevronDown, Search, X, Heart, ShoppingBag, User, LogIn } from 'lucide-react';
import { DELIVERY_ETA, formatPrice } from '../../constants/branding';
import BrandLogo from '../BrandLogo';
import CategoryBar from './CategoryBar';

/**
 * Production ADAB Header Shell — Vibrant Brand Identity
 * - Desktop (>=900px): Rich emerald gradient primary bar with crisp white logo plate,
 *   location & ETA glass pill, glowing white search bar, Wishlist, Account/Login,
 *   vibrant orange Cart CTA + white CategoryBar with active Home tab first.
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
  onSelectSuggestion,
  onRetrySuggestions,
  wishlistCount = 0,
  cartItemCount = 0,
  cartTotal = 0,
  onOpenLocation,
  onNavigate,
  onLoginClick,
}) {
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
    if (!suggestionsLoading && !suggestionsError && !(suggestionsLoaded && suggestions.length > 0)) {
      return null;
    }

    return (
      <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-60 overflow-hidden text-slate-800">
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
        ) : (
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
        )}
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
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onFocus={() => {
                  if (suggestions.length > 0) onShowSuggestions(true);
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

            {currentUser ? (
              <button
                type="button"
                id="navAuth"
                onClick={() => onNavigate('account')}
                aria-label="My account"
                className={`inline-flex items-center gap-2 h-10 pl-1.5 pr-3 rounded-xl border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'account'
                    ? 'bg-white text-brand-900 border-white'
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
                <span className="max-w-[100px] truncate">
                  {(currentUser.name || currentUser.full_name || 'Account').split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                id="navAuth"
                onClick={onLoginClick}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white hover:bg-brand-50 text-brand-900 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
              >
                <LogIn className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
                <span>Login</span>
              </button>
            )}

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
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length > 0) onShowSuggestions(true);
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
