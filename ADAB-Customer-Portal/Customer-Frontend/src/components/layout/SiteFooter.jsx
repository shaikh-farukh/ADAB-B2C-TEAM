import BrandLogo from '../BrandLogo';

export default function SiteFooter({ city = '', onNavigate }) {
  const go = (tab, options) => {
    if (onNavigate) onNavigate(tab, options);
  };

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="min-w-0">
          <BrandLogo
            variant="onDark"
            imgClassName="h-8 w-auto"
            plateClassName="px-3 py-1.5 rounded-xl bg-white/95 shadow-xs"
            className="mb-3"
          />
          <p className="text-xs sm:text-[13px] leading-relaxed text-emerald-100/90 max-w-xs">
            Your local stores, one place. Supporting neighbourhood businesses with fast, reliable delivery.
          </p>
        </div>

        <div>
          <h4>Shop</h4>
          <button type="button" onClick={() => go('stores')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            All shops
          </button>
          <button type="button" onClick={() => go('categories')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Categories
          </button>
          <button type="button" onClick={() => go('brands')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Brands
          </button>
          <button type="button" onClick={() => go('offers')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Offers
          </button>
        </div>

        <div>
          <h4>Account</h4>
          <button type="button" onClick={() => go('orders')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            My orders
          </button>
          <button type="button" onClick={() => go('orderhistory')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Order history
          </button>
          <button type="button" onClick={() => go('account', { state: { view: 'wallet', fromAccount: true } })} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Wallet
          </button>
          <button type="button" onClick={() => go('points')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Reward points
          </button>
        </div>

        <div>
          <h4>Support</h4>
          <button type="button" onClick={() => go('help')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Help centre
          </button>
          <button type="button" onClick={() => go('help', { state: { scrollTo: 'faqs' } })} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            FAQs
          </button>
          <button type="button" onClick={() => go('returns')} className="block text-left text-xs sm:text-sm py-1 text-emerald-100/85 hover:text-white transition-colors cursor-pointer">
            Returns
          </button>
        </div>

        <div className="copy">
          © 2026 ADAB · {city ? `${city} · ` : ''}Made for local businesses
        </div>
      </div>
    </footer>
  );
}

