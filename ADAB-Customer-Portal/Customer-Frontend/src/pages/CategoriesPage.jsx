import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { getCategoryImage, getCategoryStyle } from '../utils/categoryHelper';
import {
  AlertCircle,
  Sparkles,
  ChevronRight,
  ArrowUpRight,
  Layers,
  PackageSearch,
  RefreshCw
} from 'lucide-react';

function buildCategoryTreeFromFlat(flatList) {
  const map = new Map();
  const roots = [];
  flatList.forEach(c => map.set(c.id, { ...c, children: Array.isArray(c.children) ? [...c.children] : [] }));
  flatList.forEach(c => {
    if (c.parent_id && map.has(c.parent_id)) {
      const parentNode = map.get(c.parent_id);
      if (!parentNode.children.some(child => child.id === c.id)) {
        parentNode.children.push(map.get(c.id));
      }
    } else if (!c.parent_id) {
      roots.push(map.get(c.id));
    }
  });
  return roots;
}

function CategoryThumb({ cat, className = 'w-10 h-10', textClassName = 'text-xl', rounded = 'rounded-xl' }) {
  const imgUrl = getCategoryImage(cat);
  const [failedUrl, setFailedUrl] = useState(null);
  const showImage = Boolean(imgUrl) && failedUrl !== imgUrl;
  const styleMeta = getCategoryStyle(cat);

  return (
    <div className={`${className} ${rounded} bg-gradient-to-br ${styleMeta.gradient} text-white flex items-center justify-center shrink-0 overflow-hidden shadow-2xs`}>
      {showImage ? (
        <img
          src={imgUrl}
          alt={cat.name}
          onError={() => setFailedUrl(imgUrl)}
          className="w-full h-full object-cover bg-white"
        />
      ) : (
        <span className={textClassName} aria-hidden="true">{styleMeta.icon}</span>
      )}
    </div>
  );
}

export default function CategoriesPage({ onNavigate }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [categoriesError, setCategoriesError] = useState(null);

  const isMountedRef = useRef(true);
  const catsFetchedRef = useRef(false);
  const catsInFlightRef = useRef(false);

  const go = useCallback((path) => {
    if (onNavigate) {
      onNavigate(path);
    } else {
      navigate(path.startsWith('/') ? path : `/${path}`);
    }
  }, [onNavigate, navigate]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Load Category Tree via /api/v1/catalog/categories/tree (with flat fallback)
  const fetchCategories = useCallback(async (force = false) => {
    if (catsInFlightRef.current) return;
    if (!force && catsFetchedRef.current) return;
    catsFetchedRef.current = true;
    catsInFlightRef.current = true;
    if (force) {
      setLoadingCategories(true);
      setCategoriesError(null);
    }
    try {
      let roots = [];
      try {
        const res = await api.get('/catalog/categories/tree');
        const raw = res.data?.data ?? res.data;
        const list = Array.isArray(raw) ? raw : [];
        roots = list.filter(c => c && (c.parent_id === null || c.parent_id === undefined));
        if (roots.length === 0 && list.length > 0) {
          roots = buildCategoryTreeFromFlat(list);
        }
      } catch {
        const flatRes = await api.get('/catalog/categories');
        const flatRaw = flatRes.data?.data ?? flatRes.data;
        const flatList = Array.isArray(flatRaw) ? flatRaw : [];
        roots = buildCategoryTreeFromFlat(flatList);
      }
      if (!isMountedRef.current) return;
      setCategories(roots);
      setCategoriesLoaded(true);
      setCategoriesError(null);
      if (roots.length > 0) {
        const requestedSlug = searchParams.get('category') || searchParams.get('slug');
        const matched = requestedSlug
          ? roots.find(c => c.slug === requestedSlug || String(c.id) === requestedSlug)
          : null;
        setSelectedCategory(prev => {
          if (matched) return matched;
          if (prev) {
            const refreshed = roots.find(c => c.id === prev.id);
            if (refreshed) return refreshed;
          }
          return roots[0];
        });
      }
    } catch (err) {
      catsFetchedRef.current = false;
      if (!isMountedRef.current) return;
      console.error('Error fetching categories:', err);
      setCategoriesError(err.response?.data?.message || 'Unable to load departments. Please try again.');
    } finally {
      catsInFlightRef.current = false;
      if (isMountedRef.current) setLoadingCategories(false);
    }
  }, [searchParams]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchCategories(false);
  }, [fetchCategories]);

  // Sync selected parent when URL ?category= changes via browser back/forward
  useEffect(() => {
    if (categories.length === 0) return;
    const requestedSlug = searchParams.get('category') || searchParams.get('slug');
    if (requestedSlug) {
      const matched = categories.find(c => c.slug === requestedSlug || String(c.id) === requestedSlug);
      if (matched && matched.id !== selectedCategory?.id) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setSelectedCategory(matched);
      }
    }
  }, [searchParams, categories, selectedCategory?.id]);

  const handleSelectCategory = (cat) => {
    setSelectedCategory(cat);
    if (cat?.slug) {
      setSearchParams({ category: cat.slug });
    }
  };

  const openCategoryBrowse = (cat) => {
    if (!cat) return;
    const slugOrName = cat.slug || cat.name || cat.id;
    go(`browse?category=${encodeURIComponent(slugOrName)}`);
  };

  const level2Categories = Array.isArray(selectedCategory?.children) ? selectedCategory.children : [];

  return (
    <div className="animate-fade-in pb-4 md:pb-2 space-y-5">
      {/* Category Explorer Hero Banner */}
      <div className="app-header rounded-3xl p-5 sm:p-7 text-white relative overflow-hidden shadow-md">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 -skew-x-12 pointer-events-none"></div>
        <div className="absolute -right-8 -bottom-8 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>

        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 glass px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider mb-2 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Interactive Department Directory</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight">
            Shop by Category
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 mt-1 font-medium leading-relaxed">
            {categoriesLoaded
              ? `Browse ${categories.length} departments and their subcategories with express 14–45 minute delivery.`
              : 'Loading departments across local neighbourhood stores with express 14–45 minute delivery.'}
          </p>
        </div>
      </div>

      {/* Blinkit / Flipkart Style Split View (Works on both mobile and desktop) */}
      <div className="grid grid-cols-[96px_1fr] sm:grid-cols-[200px_1fr] md:grid-cols-12 gap-3 sm:gap-5 items-start">
        {/* Left Sidebar: Parent Categories */}
        <aside
          aria-label="Parent categories"
          className="md:col-span-4 lg:col-span-3 bg-white border border-gray-200/80 rounded-2xl sm:rounded-3xl p-1.5 sm:p-3 shadow-xs sticky top-14 min-[900px]:top-28 max-h-[calc(100dvh-136px)] overflow-y-auto"
        >
          <div className="hidden sm:flex px-3 py-2 items-center justify-between border-b border-gray-100 mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              Categories {categoriesLoaded ? `(${categories.length})` : ''}
            </span>
          </div>

          <div className="space-y-1">
            {loadingCategories ? (
              <div className="space-y-2 p-1">
                {[1, 2, 3, 4, 5, 6].map(n => (
                  <div key={n} className="h-14 sm:h-12 bg-gray-100 rounded-2xl animate-pulse"></div>
                ))}
              </div>
            ) : categoriesError ? (
              <div className="p-2.5 sm:p-3 bg-red-50 border border-red-200 rounded-2xl text-[11px] sm:text-xs text-red-700 space-y-2">
                <div className="flex items-center gap-1.5 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{categoriesError}</span>
                </div>
                <button
                  type="button"
                  disabled={loadingCategories}
                  onClick={() => fetchCategories(true)}
                  className="px-2.5 py-1.5 bg-white border border-red-200 rounded-xl font-bold text-red-800 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingCategories ? 'animate-spin' : ''}`} /> Retry
                </button>
              </div>
            ) : categoriesLoaded ? (
              categories.map(cat => {
                const isSelected = selectedCategory?.id === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectCategory(cat)}
                    className={`w-full flex flex-col sm:flex-row items-center sm:justify-between gap-1 sm:gap-2.5 px-1.5 py-2.5 sm:px-3 sm:py-2.5 rounded-xl sm:rounded-2xl font-bold text-[10px] sm:text-xs text-center sm:text-left transition-all cursor-pointer border-l-4 ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-700 shadow-xs'
                        : 'border-transparent text-gray-700 hover:bg-gray-100/80 hover:text-gray-900'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5 min-w-0 w-full">
                      <CategoryThumb
                        cat={cat}
                        className="w-10 h-10 sm:w-9 sm:h-9"
                        textClassName="text-lg sm:text-base"
                        rounded="rounded-xl"
                      />
                      <span className="line-clamp-2 sm:truncate leading-tight">{cat.name}</span>
                    </div>
                    <ChevronRight className={`hidden sm:block w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-emerald-700' : 'text-gray-400'}`} />
                  </button>
                );
              })
            ) : null}
          </div>
        </aside>

        {/* Right Side: Selected Parent's Level-2 Sections & Level-3 Subcategory Cards */}
        <section className="md:col-span-8 lg:col-span-9 space-y-5 min-w-0">
          {categoriesLoaded && !categoriesError && selectedCategory && (
            <>
              {/* Selected Parent Header Card */}
              <div className="bg-white border border-gray-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <CategoryThumb
                    cat={selectedCategory}
                    className="w-12 h-12 sm:w-14 sm:h-14"
                    textClassName="text-2xl"
                    rounded="rounded-2xl"
                  />
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-xl font-black text-gray-900 truncate">
                      {selectedCategory.name}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-gray-500 font-medium mt-0.5">
                      {level2Categories.length > 0
                        ? `${level2Categories.length} subcategories available`
                        : 'Browse all products in this category'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openCategoryBrowse(selectedCategory)}
                  className="inline-flex items-center justify-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-xl sm:rounded-2xl text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto shrink-0 shadow-xs"
                >
                  <span>View All in {selectedCategory.name}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Level-2 Section Headings with Level-3 Cards Below */}
              {level2Categories.length === 0 ? (
                <div className="bg-white border border-gray-200/80 rounded-3xl p-8 text-center space-y-3 shadow-xs">
                  <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
                    <PackageSearch className="w-7 h-7" />
                  </div>
                  <h3 className="font-extrabold text-base text-gray-900">
                    No subcategories under {selectedCategory.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openCategoryBrowse(selectedCategory)}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                  >
                    Browse {selectedCategory.name} Products
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {level2Categories.map(l2 => {
                    const level3Categories = Array.isArray(l2.children) ? l2.children : [];
                    return (
                      <div
                        key={l2.id}
                        className="bg-white border border-gray-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-3.5"
                      >
                        {/* Level-2 Clickable Section Heading */}
                        <button
                          type="button"
                          onClick={() => openCategoryBrowse(l2)}
                          className="w-full flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100 group text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CategoryThumb
                              cat={l2}
                              className="w-8 h-8"
                              textClassName="text-base"
                              rounded="rounded-lg"
                            />
                            <h3 className="text-sm sm:text-base font-black text-gray-900 group-hover:text-emerald-700 transition-colors truncate">
                              {l2.name}
                            </h3>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-extrabold text-emerald-700 group-hover:translate-x-0.5 transition-transform shrink-0">
                            <span>View all</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </button>

                        {/* Level-3 Subcategory Image Cards */}
                        {level3Categories.length > 0 ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3.5">
                            {level3Categories.map(l3 => (
                              <button
                                key={l3.id}
                                type="button"
                                onClick={() => openCategoryBrowse(l3)}
                                className="group flex flex-col items-center p-2 sm:p-3 rounded-2xl bg-gray-50/70 hover:bg-emerald-50/70 border border-gray-100 hover:border-emerald-300 transition-all text-center cursor-pointer shadow-2xs hover:shadow-sm"
                              >
                                <CategoryThumb
                                  cat={l3}
                                  className="w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 group-hover:scale-105 transition-transform duration-200"
                                  textClassName="text-2xl sm:text-3xl"
                                  rounded="rounded-2xl"
                                />
                                <span className="mt-2.5 text-[11px] sm:text-xs font-bold text-gray-800 group-hover:text-emerald-800 line-clamp-2 leading-snug">
                                  {l3.name}
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openCategoryBrowse(l2)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                          >
                            <span>Browse all {l2.name} products</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
