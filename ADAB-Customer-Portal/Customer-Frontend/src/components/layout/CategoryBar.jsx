import { Home, Compass, LayoutGrid, Tag, Store, Award, ShieldCheck } from 'lucide-react';

const SECONDARY_LINKS = [
  { id: 'home', label: 'Home', Icon: Home, match: (t) => t === 'home' || t === '' },
  { id: 'browse', label: 'Browse', Icon: Compass, match: (t) => t === 'browse' },
  { id: 'categories', label: 'Categories', Icon: LayoutGrid, match: (t) => t === 'categories' },
  { id: 'offers', label: 'Offers', Icon: Tag, match: (t) => t === 'offers', accent: true },
  { id: 'stores', label: 'Shops', Icon: Store, match: (t) => t === 'stores' || t === 'shops' },
  { id: 'brands', label: 'Brands', Icon: Award, match: (t) => t === 'brands' || t.startsWith('brands/') },
];

const QUICK_AISLES = [
  { label: 'Fresh Veggies', path: 'browse?category=fruits-vegetables' },
  { label: 'Milk & Dairy', path: 'browse?category=dairy-eggs' },
  { label: 'Pantry Staples', path: 'browse?category=pantry-staples' },
  { label: 'Snacks', path: 'browse?category=snacks-packaged-foods' },
  { label: 'Beverages', path: 'browse?category=beverages' },
];

export default function CategoryBar({ activeTab = 'home', onNavigate }) {
  return (
    <nav
      aria-label="Primary sections"
      className="hidden min-[900px]:block w-full bg-white border-b border-slate-200/90 shadow-2xs"
    >
      <div className="w-full max-w-full px-5 xl:px-7 2xl:px-8 h-11 flex items-center justify-between gap-4">
        {/* Left: Primary section tabs aligned directly under the ADAB logo */}
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scroll shrink-0">
          {SECONDARY_LINKS.map(({ id, label, Icon, match, accent }) => {
            const isActive = match(activeTab);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-brand-50 text-brand-800 border border-brand-200/90 shadow-2xs font-bold'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-brand-800 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive
                      ? 'text-brand-700'
                      : accent
                      ? 'text-accent-500'
                      : 'text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Center: Quick aisle links spread evenly across the middle */}
        <div className="hidden lg:flex items-center justify-center gap-2 xl:gap-4 overflow-x-auto hide-scroll min-w-0 flex-1 border-x border-slate-100 px-4">
          {QUICK_AISLES.map((aisle) => (
            <button
              key={aisle.label}
              type="button"
              onClick={() => onNavigate(aisle.path)}
              className="px-2.5 h-8 rounded-full text-xs font-medium text-slate-600 hover:text-brand-700 hover:bg-brand-50/70 whitespace-nowrap transition-colors cursor-pointer shrink-0"
            >
              {aisle.label}
            </button>
          ))}
        </div>

        {/* Right: Trust indicator aligned directly under Cart */}
        <span className="hidden xl:inline-flex items-center gap-1.5 text-xs font-semibold text-brand-800 shrink-0 whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 text-brand-600" aria-hidden="true" />
          Verified neighbourhood kiranas
        </span>
      </div>
    </nav>
  );
}
