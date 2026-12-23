import { useCallback, useState, useEffect } from 'react';
import { RewardAPI } from '../services/api';

import Icon from './ui/Icon';
/**
 * Reward Points & Ledger View (sec-points)
 * Features:
 * 1. Points Balance Banner:
 *    - High-contrast gradient card (from-amber-400 to-orange-500)
 *    - Big points counter (#pointsBig e.g. 2,840)
 *    - Redemption rule: "1 point = ₹1 off · Max 50% per order"
 *    - Rupee equivalent valuation & Loyalty Tier pill (BRONZE, SILVER, GOLD)
 *    - Tier progression progress bar
 * 2. Points Ledger:
 *    - Chronological transaction list
 *    - Positive points earned from orders (+56 in text-green-700)
 *    - Negative points checkout discounts (-180 in text-orange-600)
 *    - Filter by transaction type (ALL, EARN_ORDER, REDEEM_ORDER, SIGNUP_BONUS)
 * 3. Redemption & Benefits Guide:
 *    - Clear rules explaining 1 pt = ₹1, 50% max order discount, and tier multipliers
 */
export default function PointsView({
  onBack,
  onNavigate,
  initialSummary = null,
  initialLedger = [],
  pointsBalance: pointsBalanceProp = null,
  onPointsChange = null
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [ledger, setLedger] = useState(initialLedger);
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState('ALL');

  // Load live rewards data from backend API
  const refreshRewardsData = useCallback(async () => {
    try {
      setLoading(true);
      const [sumRes, ledRes] = await Promise.allSettled([
        RewardAPI.getRewardsSummary(),
        RewardAPI.getLedger({
          transaction_type: activeFilter === 'ALL' ? '' : activeFilter,
          limit: 50
        })
      ]);

      if (sumRes.status === 'fulfilled' && sumRes.value?.data) {
        setSummary(sumRes.value.data);
        if (onPointsChange && typeof sumRes.value.data.points_balance === 'number') {
          onPointsChange(sumRes.value.data.points_balance);
        }
      }
      if (ledRes.status === 'fulfilled' && ledRes.value?.data) {
        setLedger(ledRes.value.data.ledger || ledRes.value.data);
      }
    } catch (err) {
      console.warn('Failed to load rewards data:', err.message);
    } finally {
      setLoading(false);
    }
  }, [activeFilter, onPointsChange]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshRewardsData();
    });
    return () => {
      active = false;
    };
  }, [refreshRewardsData]);

  // Points values
  const pointsBalance = typeof summary?.points_balance === 'number'
    ? summary.points_balance
    : (typeof pointsBalanceProp === 'number' ? pointsBalanceProp : 0);
  const lifetimeEarned = summary?.lifetime_earned ?? pointsBalance;
  const currentTier = summary?.tier || (lifetimeEarned >= 2000 ? 'GOLD' : lifetimeEarned >= 500 ? 'SILVER' : 'BRONZE');
  const rupeeValue = summary?.rupee_value || Number(pointsBalance).toFixed(2);
  const tierBenefits = summary?.tier_benefits || {};
  const multiplier = tierBenefits?.multiplier || (currentTier === 'GOLD' ? '1.5x' : currentTier === 'SILVER' ? '1.25x' : '1.0x');

  // Tier progress calculation
  const getNextTierDetails = () => {
    if (currentTier === 'GOLD') {
      return { next: null, needed: 0, progress: 100, label: 'Highest VIP Tier Reached' };
    }
    if (currentTier === 'SILVER') {
      const needed = Math.max(0, 2000 - lifetimeEarned);
      const progress = Math.min(100, Math.round(((lifetimeEarned - 500) / 1500) * 100));
      return { next: 'GOLD', needed, progress, label: `${needed} pts to GOLD (1.5x points & Free Delivery)` };
    }
    const needed = Math.max(0, 500 - lifetimeEarned);
    const progress = Math.min(100, Math.round((lifetimeEarned / 500) * 100));
    return { next: 'SILVER', needed, progress, label: `${needed} pts to SILVER (1.25x points)` };
  };

  const nextTier = getNextTierDetails();

  // Helper date formatter
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return String(dateStr);
    }
  };

  // Helper transaction label
  const getTransactionLabel = (tx) => {
    const type = (tx.transaction_type || '').toUpperCase();
    const ref = tx.reference_id;

    if (type === 'EARN_ORDER') {
      return ref ? `+ Order #${ref.slice(0, 12)}` : '+ Order purchase points';
    }
    if (type === 'REDEEM_ORDER') {
      return ref ? `- Checkout discount (#${ref.slice(0, 8)})` : '- Checkout discount';
    }
    if (type === 'SIGNUP_BONUS') {
      return '+ Welcome bonus points';
    }
    if (type === 'EARN_POS') {
      return '+ In-store POS purchase';
    }
    return tx.points_change >= 0 ? `+ Points credit` : `- Points redemption`;
  };

  const tiers = [
    {
      name: 'BRONZE',
      minPoints: 0,
      multiplier: '1.0x',
      perk: 'Earn 1 pt per ₹100 spent',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-200'
    },
    {
      name: 'SILVER',
      minPoints: 500,
      multiplier: '1.25x',
      perk: '25% faster points earning',
      badgeClass: 'bg-slate-100 text-slate-800 border-slate-200'
    },
    {
      name: 'GOLD',
      minPoints: 2000,
      multiplier: '1.5x',
      perk: '1.5x points + Free Delivery',
      badgeClass: 'bg-yellow-100 text-yellow-900 border-yellow-300'
    }
  ];

  const ledgerCount = Array.isArray(ledger) ? ledger.length : 0;

  return (
    <section id="sec-points" className="w-full max-w-7xl 2xl:max-w-[1440px] mx-auto pt-2 pb-4 md:pb-6 space-y-5">
      {/* 1. Header & Navigation */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-700 flex items-center justify-center transition cursor-pointer border border-gray-200 shrink-0"
              title="Back to Account"
              aria-label="Back to Account"
            >
              <Icon name="arrow-left" className="text-xs" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight truncate">
              Reward Points &amp; Loyalty Ledger
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Earn on every order, save directly on checkout totals
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={refreshRewardsData}
            disabled={loading}
            className="px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-bold text-gray-700 transition cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            title="Refresh points & ledger"
          >
            <Icon name={`fa-solid fa-arrows-rotate text-xs ${loading ? 'animate-spin text-emerald-700' : 'text-gray-500'}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('stores')}
            className="green-btn !w-full sm:!w-auto !py-2 !px-4 text-xs font-bold shrink-0 inline-flex items-center justify-center"
          >
            <Icon name="bag-shopping" className="mr-1.5" />
            <span>Shop &amp; Earn</span>
          </button>
        </div>
      </div>

      {/* Main Responsive 2-Column Desktop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-start">
        {/* LEFT COLUMN: Balance Hero, Stats, Tier Roadmap */}
        <div className="lg:col-span-5 space-y-4">
          {/* 2. POINTS BALANCE BANNER */}
          <div
            className="points-hero-card bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden space-y-4 border border-amber-500/20"
            style={{
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 45%, #EA580C 100%)',
              color: '#ffffff'
            }}
          >
            {/* Subtle background decorative shapes */}
            <div className="absolute -right-6 -bottom-6 w-36 h-36 bg-white/10 rounded-full blur-xl pointer-events-none"></div>
            <div className="absolute right-12 top-4 w-16 h-16 bg-white/10 rounded-full blur-lg pointer-events-none"></div>

            {/* Top: Tier badge & Rupee valuation */}
            <div className="flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2">
                <span className="bg-black/25 backdrop-blur-md text-amber-100 text-[11px] font-extrabold uppercase px-3 py-1 rounded-full border border-white/20 flex items-center gap-1.5 shadow-sm">
                  <Icon name="crown" className="text-amber-200" />
                  <span>{`${currentTier} TIER · ${multiplier}`}</span>
                </span>
              </div>

              <span className="bg-black/20 backdrop-blur-md text-white text-xs font-bold px-3 py-1 rounded-full border border-white/20 shadow-sm">
                {`Worth ₹${Number(rupeeValue).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </span>
            </div>

            {/* Center: Available Points & Big Count */}
            <div className="text-center relative z-10 py-1">
              <div className="text-sm text-amber-100/90 font-medium tracking-wide">Available points</div>
              <div
                className="text-4xl md:text-5xl font-black mt-1 tracking-tight text-white drop-shadow-sm"
                id="pointsBig"
                data-testid="points-big"
              >
                {Number(pointsBalance).toLocaleString('en-IN')}
              </div>
              <div className="text-xs sm:text-sm text-white/95 mt-2 font-medium bg-black/15 py-1 px-3 rounded-full inline-block backdrop-blur-xs">
                1 point = ₹1 off · Max 50% per order
              </div>
            </div>

            {/* Bottom: Loyalty Tier Progress Bar */}
            <div className="pt-2 border-t border-white/20 relative z-10 space-y-1.5">
              <div className="flex justify-between items-center gap-2 text-xs">
                <span className="text-white/90 font-bold flex items-center gap-1.5 shrink-0">
                  <Icon name="gem" className="text-xs text-amber-200" />
                  <span>Tier Progress</span>
                </span>
                <span className="font-extrabold text-amber-100 text-right">{nextTier.label}</span>
              </div>

              <div className="w-full bg-black/25 rounded-full h-2.5 overflow-hidden p-0.5 border border-white/10">
                <div
                  className="bg-white h-full rounded-full transition-all duration-500 shadow-sm"
                  style={{ width: `${Math.max(5, nextTier.progress)}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* 3. Quick Stats Grid */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="bg-white border border-gray-100 rounded-2xl p-2.5 sm:p-4 text-center shadow-xs">
              <div className="text-[11px] sm:text-xs text-gray-500 font-medium">Lifetime Earned</div>
              <div className="text-base sm:text-lg font-extrabold text-gray-900 mt-1">
                {Number(lifetimeEarned).toLocaleString('en-IN')} <span className="text-xs text-gray-400">pts</span>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-2.5 sm:p-4 text-center shadow-xs">
              <div className="text-[11px] sm:text-xs text-gray-500 font-medium">Points Multiplier</div>
              <div className="text-base sm:text-lg font-extrabold text-brand-green mt-1">
                {multiplier}
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl p-2.5 sm:p-4 text-center shadow-xs">
              <div className="text-[11px] sm:text-xs text-gray-500 font-medium">Direct Discount</div>
              <div className="text-base sm:text-lg font-extrabold text-amber-600 mt-1">
                ₹1 <span className="text-xs text-gray-400">per pt</span>
              </div>
            </div>
          </div>

          {/* 4. Loyalty Tier Roadmap */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-gray-900 flex items-center gap-2">
                <Icon name="award" className="text-amber-500" />
                <span>Loyalty Tiers &amp; Perks</span>
              </h3>
              <span className="text-[11px] font-bold text-gray-500">
                {Number(lifetimeEarned).toLocaleString('en-IN')} lifetime pts
              </span>
            </div>

            <div className="space-y-2">
              {tiers.map((tier) => {
                const isCurrent = currentTier === tier.name;
                const isUnlocked = lifetimeEarned >= tier.minPoints;
                return (
                  <div
                    key={tier.name}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition ${
                      isCurrent
                        ? 'border-amber-300 bg-amber-50/70'
                        : isUnlocked
                        ? 'border-emerald-100 bg-emerald-50/30'
                        : 'border-gray-100 bg-gray-50/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border shrink-0 ${tier.badgeClass}`}>
                        {tier.name}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-gray-900 truncate">{tier.perk}</div>
                        <div className="text-[11px] text-gray-500">
                          {tier.minPoints === 0 ? 'Starter tier' : `${tier.minPoints.toLocaleString('en-IN')}+ lifetime pts`}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-black text-emerald-700">{tier.multiplier}</div>
                      <div className="text-[10px] font-bold text-gray-500">
                        {isCurrent ? 'Current' : isUnlocked ? 'Unlocked' : 'Locked'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Points Activity Ledger, Quick Actions & How Points Work */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-xs space-y-4">
            {/* Ledger Header & Filters */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm sm:text-base text-gray-900 flex items-center gap-2">
                    <Icon name="clock-rotate-left" className="text-amber-500" />
                    <span>Points Activity Ledger</span>
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-gray-100 text-gray-600">
                    {ledgerCount} {ledgerCount === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  Audited transaction log of points earned and discounts applied
                </p>
              </div>

              {/* Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0 text-xs">
                {[
                  { id: 'ALL', label: 'All Transactions' },
                  { id: 'EARN_ORDER', label: 'Orders Earned' },
                  { id: 'REDEEM_ORDER', label: 'Discounts Used' },
                  { id: 'SIGNUP_BONUS', label: 'Bonuses' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`filter-chip-${f.id}`}
                    onClick={() => setActiveFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition whitespace-nowrap cursor-pointer ${
                      activeFilter === f.id
                        ? 'bg-brand-700 text-white shadow-xs'
                        : 'bg-gray-100 text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Loading Spinner */}
            {loading && (
              <div className="py-12 text-center text-gray-400 space-y-2">
                <Icon name="spinner" className="animate-spin text-xl text-amber-500" />
                <p className="text-xs">Updating points ledger...</p>
              </div>
            )}

            {/* Ledger Rows */}
            {!loading && ledger.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center text-lg mx-auto">
                  <Icon name="receipt" />
                </div>
                <div className="font-bold text-sm text-gray-800">No ledger transactions yet</div>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  Points earned from your delivered orders and discounts applied at checkout will be documented here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-sm lg:min-h-[168px] lg:max-h-[420px] lg:overflow-y-auto lg:pr-1">
                {ledger.map((tx, idx) => {
                  const isPositive = Number(tx.points_change) >= 0;
                  const formattedDate = formatDate(tx.created_at);

                  return (
                    <div
                      key={tx.id || idx}
                      data-testid="points-ledger-row"
                      className="flex items-center justify-between gap-3 p-3.5 bg-gray-50/80 hover:bg-gray-50 rounded-xl border border-gray-100 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs shrink-0 ${
                            isPositive
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-orange-100 text-orange-600'
                          }`}
                        >
                          <Icon name={`fa-solid ${isPositive ? 'fa-arrow-trend-up' : 'fa-tag'}`} />
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-bold text-xs sm:text-sm text-gray-900 flex items-center gap-1.5 truncate">
                            <span data-testid="points-transaction-label" className="truncate">{getTransactionLabel(tx)}</span>
                          </div>
                          <div className="text-[11px] text-gray-500 flex items-center gap-2 flex-wrap">
                            <span>{formattedDate || 'Recent'}</span>
                            {tx.balance_after !== undefined && tx.balance_after !== null && (
                              <>
                                <span>•</span>
                                <span className="font-mono">{`Balance: ${tx.balance_after} pts`}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        data-testid="points-change"
                        className={`font-bold font-mono text-sm sm:text-base shrink-0 ${
                          isPositive ? 'text-green-700' : 'text-orange-600'
                        }`}
                      >
                        {isPositive ? `+${tx.points_change}` : `${tx.points_change}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Earn & Redeem Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold text-gray-900">Earn More Coins</div>
                <p className="text-[11px] text-gray-500">
                  Order from local stores to earn {multiplier} points.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('browse')}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-extrabold transition cursor-pointer shrink-0"
              >
                Browse
              </button>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold text-gray-900">Redeem at Checkout</div>
                <p className="text-[11px] text-gray-500">
                  Save up to ₹{Number(pointsBalance).toLocaleString('en-IN')} on your next cart.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate && onNavigate('cart')}
                className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-extrabold transition cursor-pointer shrink-0"
              >
                View Cart
              </button>
            </div>
          </div>

          {/* 5. How Points Work Guide */}
          <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4 sm:p-5 text-xs space-y-3">
            <h4 className="font-extrabold text-emerald-950 flex items-center gap-1.5 text-sm">
              <Icon name="circle-info" className="text-emerald-700" />
              <span>How ADAB Loyalty Points Work</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-emerald-900">
              <div className="bg-white/80 rounded-xl p-3 border border-emerald-100 space-y-1">
                <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                  <Icon name="bag-shopping" className="text-emerald-700 text-[11px]" />
                  <span>Earn on Every Purchase:</span>
                </div>
                <p className="text-[11px] text-emerald-900/90 leading-relaxed">
                  Earn ~1 point for every ₹100 spent on delivered neighborhood orders.
                </p>
              </div>

              <div className="bg-white/80 rounded-xl p-3 border border-emerald-100 space-y-1">
                <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                  <Icon name="indian-rupee-sign" className="text-amber-600 text-[11px]" />
                  <span>Direct Value:</span>
                </div>
                <p className="text-[11px] text-emerald-900/90 leading-relaxed">
                  1 reward point = ₹1 direct reduction on your order checkout total.
                </p>
              </div>

              <div className="bg-white/80 rounded-xl p-3 border border-emerald-100 space-y-1">
                <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                  <Icon name="bolt" className="text-emerald-700 text-[11px]" />
                  <span>Instant Redemption:</span>
                </div>
                <p className="text-[11px] text-emerald-900/90 leading-relaxed">
                  Apply up to 50% of your total order amount using available reward points.
                </p>
              </div>

              <div className="bg-white/80 rounded-xl p-3 border border-emerald-100 space-y-1">
                <div className="font-extrabold text-emerald-950 flex items-center gap-1.5">
                  <Icon name="crown" className="text-amber-500 text-[11px]" />
                  <span>Tier Progression:</span>
                </div>
                <p className="text-[11px] text-emerald-900/90 leading-relaxed">
                  Reach 500 lifetime points for Silver (1.25x) and 2,000 for Gold (1.5x &amp; Free Delivery).
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
