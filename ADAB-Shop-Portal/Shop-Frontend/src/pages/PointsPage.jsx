import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { sellerApi } from '../api/sellerApi';
import { useTranslation } from '../context/LanguageContext';

const LEDGER_LABELS = {
  EARN_ORDER: 'Order Reward Earned',
  EARN_POS: 'POS Walk-in Sale Reward',
  REDEEM_ORDER: 'Redeemed at B2B Checkout',
  SIGNUP_BONUS: 'Welcome Bonus Points',
};

export default function PointsPage() {
  const { t } = useTranslation();
  const [pointsData, setPointsData] = useState({
    balance: 0,
    total_earned: 0,
    total_redeemed: 0,
    expiring_soon: 0,
    tier: 'BRONZE',
    history: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    sellerApi.getPoints()
      .then((res) => {
        if (!active) return;
        const data = res?.data !== undefined ? res.data : res;
        const resolved = data?.data || data;
        if (resolved) {
          setPointsData({
            balance: Number(resolved.balance || 0),
            total_earned: Number(resolved.total_earned || 0),
            total_redeemed: Number(resolved.total_redeemed || 0),
            expiring_soon: Number(resolved.expiring_soon || 0),
            tier: resolved.tier || 'BRONZE',
            history: Array.isArray(resolved.history) ? resolved.history : [],
          });
        }
      })
      .catch(() => {
        // Fallback preserves default zeroed balance
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const history = Array.isArray(pointsData.history) ? pointsData.history : [];

  return (
    <section id="sec-points" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">{t('pointsTitle', 'Reward Points')}</h1>
          <p className="text-sm text-gray-500">{t('pointsSubtitle', 'Earn when you sell AND when you buy — redeem on your next purchase')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/buycart" className="btn-primary !text-xs inline-flex items-center gap-1.5">
            <i className="fa-solid fa-cart-shopping"></i>
            <span>Redeem in B2B Cart</span>
          </Link>
          <Link to="/catalog" className="btn-soft !text-xs inline-flex items-center gap-1.5">
            <i className="fa-solid fa-boxes-stacked"></i>
            <span>Wholesale Catalog</span>
          </Link>
        </div>
      </div>

      <div className="card p-6 bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md">
        <div className="flex items-center justify-between gap-2">
          <div className="text-amber-100 text-sm">{t('pointsBalance', 'Your balance')}</div>
          <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-extrabold uppercase tracking-wider">
            {pointsData.tier || 'BRONZE'} Tier
          </span>
        </div>
        <div className="text-4xl font-extrabold mt-1" id="pointsBig">
          {loading ? '...' : Number(pointsData.balance || 0).toLocaleString('en-IN')}
        </div>
        <div className="text-amber-100 text-sm mt-1">{t('pointsConversionRule', '1 point = ₹1 discount · Valid 12 months')}</div>
        <div className="grid grid-cols-3 gap-2 mt-4 text-center text-xs">
          <div className="bg-white/20 rounded-lg p-2">
            <div className="font-bold text-lg">+{Number(pointsData.total_earned || 0).toLocaleString('en-IN')}</div>
            <div className="text-amber-100">{t('pointsTotalEarned', 'Total Earned')}</div>
          </div>
          <div className="bg-white/20 rounded-lg p-2">
            <div className="font-bold text-lg">{Number(pointsData.expiring_soon || 0).toLocaleString('en-IN')}</div>
            <div className="text-amber-100">{t('pointsExpiringSoon', 'Expiring Soon')}</div>
          </div>
          <div className="bg-white/20 rounded-lg p-2">
            <div className="font-bold text-lg">-{Number(pointsData.total_redeemed || 0).toLocaleString('en-IN')}</div>
            <div className="text-amber-100">{t('pointsRedeemed', 'Redeemed')}</div>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="card p-4 border-green-200">
          <h3 className="font-bold mb-2 text-green-800"><i className="fa-solid fa-arrow-up mr-1"></i> {t('pointsEarnSell', 'Earn when you SELL')}</h3>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-gray-50"><td className="py-2">Customer app order</td><td className="py-2 text-right font-bold text-green-700">1 pt / ₹100</td></tr>
              <tr className="border-b border-gray-50"><td className="py-2">Sell to other store</td><td className="py-2 text-right font-bold text-green-700">2 pts / ₹100</td></tr>
              <tr className="border-b border-gray-50"><td className="py-2">POS walk-in bill</td><td className="py-2 text-right font-bold text-green-700">1 pt / ₹100</td></tr>
              <tr><td className="py-2">Export sale</td><td className="py-2 text-right font-bold text-green-700">3 pts / ₹100</td></tr>
            </tbody>
          </table>
        </div>
        <div className="card p-4 border-blue-200">
          <h3 className="font-bold mb-2 text-blue-800"><i className="fa-solid fa-cart-shopping mr-1"></i> {t('pointsEarnBuy', 'Earn when you BUY')}</h3>
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-gray-50"><td className="py-2">Buy from other store (UPI/cash)</td><td className="py-2 text-right font-bold text-blue-700">0.5 pt / ₹100</td></tr>
              <tr className="border-b border-gray-50"><td className="py-2">Buy on credit</td><td className="py-2 text-right font-bold text-blue-700">1 pt / ₹100</td></tr>
              <tr className="border-b border-gray-50"><td className="py-2">Repeat order bonus</td><td className="py-2 text-right font-bold text-blue-700">+50 pts flat</td></tr>
              <tr><td className="py-2">First buy from new store</td><td className="py-2 text-right font-bold text-blue-700">+100 pts flat</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="card p-4">
        <h3 className="font-bold mb-2">{t('pointsHowToUse', 'How you use points')}</h3>
        <ul className="text-sm text-gray-600 space-y-1 grid sm:grid-cols-2 gap-x-4">
          <li>{t('pointsRule1', '✓ Redeem when buying stock from stores')}</li>
          <li>{t('pointsRule2', '✓ Max 50% of order value')}</li>
          <li>{t('pointsRule3', '✓ Cannot use on same order you earn on')}</li>
          <li>{t('pointsRule4', '✓ Auto-suggested at checkout')}</li>
        </ul>
      </div>

      {/* Points Activity Ledger */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-gray-900">Recent Points Activity</h3>
          <span className="text-xs text-gray-400">{history.length} transaction{history.length === 1 ? '' : 's'}</span>
        </div>

        {history.length === 0 ? (
          <div className="text-xs text-gray-500 py-4 text-center bg-gray-50 rounded-xl">
            No reward point transactions yet. Complete an order, POS bill, or B2B restock to earn points!
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {history.map((entry, idx) => {
              const delta = Number(entry.points_change || 0);
              const isCredit = delta >= 0;
              return (
                <div key={entry.id || idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-gray-900">
                      {LEDGER_LABELS[entry.transaction_type] || entry.transaction_type}
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {entry.reference_id ? `Ref: ${entry.reference_id} · ` : ''}
                      {entry.created_at ? new Date(entry.created_at).toLocaleDateString('en-IN') : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-extrabold ${isCredit ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {isCredit ? `+${delta}` : delta} pts
                    </div>
                    <div className="text-[10px] text-gray-400">
                      Bal: {Number(entry.balance_after || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
