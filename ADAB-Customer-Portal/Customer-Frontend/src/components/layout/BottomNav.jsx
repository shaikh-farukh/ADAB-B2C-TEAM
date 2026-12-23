import { Home, LayoutGrid, Store, ShoppingBag, User } from 'lucide-react';

const MOBILE_TABS = [
  { id: 'home', label: 'Home', Icon: Home, match: (t, isAuth) => t === 'home' || isAuth },
  { id: 'categories', label: 'Categories', Icon: LayoutGrid, match: (t) => t === 'categories' || t === 'browse' },
  { id: 'stores', label: 'Shops', Icon: Store, match: (t) => t === 'stores' || t === 'shops' },
  { id: 'orders', label: 'Orders', Icon: ShoppingBag, match: (t) => t === 'orders' || t === 'orderhistory' || t === 'track' },
  { id: 'account', label: 'Account', Icon: User, match: (t) => t === 'account' || t === 'wallet' },
];

export default function BottomNav({
  activeTab = 'home',
  isAuthPage = false,
  hasActiveOrder = false,
  unreadNotifications = 0,
  onNavigate,
}) {
  return (
    <nav aria-label="Mobile navigation" className="bottom-nav">
      <div className="grid grid-cols-5 w-full max-w-[560px] mx-auto px-1 py-1">
        {MOBILE_TABS.map(({ id, label, Icon, match }) => {
          const isActive = match(activeTab, isAuthPage);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 rounded-xl transition-colors cursor-pointer min-w-0 ${
                isActive ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span
                className={`inline-flex items-center justify-center w-10 h-6 rounded-full transition-colors ${
                  isActive ? 'bg-brand-50' : ''
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
              </span>
              <span className={`text-[10px] leading-tight truncate max-w-full ${isActive ? 'font-bold' : 'font-medium'}`}>
                {label}
              </span>

              {id === 'orders' && hasActiveOrder && (
                <span
                  aria-label="Active order"
                  className="absolute top-1.5 right-1/4 w-2 h-2 bg-accent-500 rounded-full"
                />
              )}

              {id === 'account' && unreadNotifications > 0 && (
                <span
                  id="navNotifBadge"
                  data-testid="bottom-nav-notif-badge"
                  className="absolute top-1 right-[18%] min-w-[16px] h-4 px-1 bg-accent-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center leading-none"
                >
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

