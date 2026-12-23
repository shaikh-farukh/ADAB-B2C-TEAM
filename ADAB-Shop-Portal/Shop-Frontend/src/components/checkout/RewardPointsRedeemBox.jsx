import { clampRedeemPoints, getRedemptionLimits } from '../../utils/rewardPoints';

export default function RewardPointsRedeemBox({
  availablePoints = 0,
  orderTotal = 0,
  isCredit = false,
  appliedPoints = 0,
  onChangePoints,
  loading = false,
}) {
  const { availableBalance, maxRedeemable, estimatedEarn } = getRedemptionLimits({
    balance: availablePoints,
    orderTotal,
    isCredit,
  });

  const effectivePoints = clampRedeemPoints(appliedPoints, maxRedeemable);
  const isApplied = effectivePoints > 0;

  return (
    <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-extrabold text-amber-950">
          <i className="fa-solid fa-coins text-amber-600"></i>
          <span>ADAB Reward Points</span>
        </div>
        <span className="font-bold text-amber-800">
          {loading ? '...' : `${availableBalance.toLocaleString('en-IN')} pts`}
        </span>
      </div>

      {maxRedeemable > 0 ? (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="flex items-center gap-2 font-semibold text-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={isApplied}
                onChange={(e) => onChangePoints(e.target.checked ? maxRedeemable : 0)}
                className="rounded border-amber-300 text-amber-600 focus:ring-amber-500"
              />
              <span>Redeem points (1 pt = ₹1, max 50%)</span>
            </label>

            {!isApplied && (
              <button
                type="button"
                onClick={() => onChangePoints(maxRedeemable)}
                className="px-2 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
              >
                Suggested: Apply {maxRedeemable} pts (-₹{maxRedeemable})
              </button>
            )}
          </div>

          {isApplied && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                aria-label="Points to redeem"
                min={0}
                max={maxRedeemable}
                value={effectivePoints}
                onChange={(e) => onChangePoints(clampRedeemPoints(e.target.value, maxRedeemable))}
                className="w-28 px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-mono font-bold text-xs text-gray-900 outline-none focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => onChangePoints(maxRedeemable)}
                className="px-2 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold text-[11px] hover:bg-amber-100 cursor-pointer"
              >
                Max ({maxRedeemable})
              </button>
              <button
                type="button"
                onClick={() => onChangePoints(0)}
                className="text-[11px] text-gray-500 hover:text-gray-800 underline cursor-pointer ml-auto"
              >
                Remove
              </button>
            </div>
          )}

          <div className="text-[11px] font-medium text-amber-900">
            {isApplied
              ? `Saving ₹${effectivePoints.toLocaleString('en-IN')} now · Points aren't earned on redeemed orders`
              : `Skip redeeming to earn +${estimatedEarn} pts on this order`}
          </div>
        </>
      ) : (
        <div className="text-[11px] text-gray-600">
          {availableBalance === 0
            ? `No points available yet. Place this order to earn +${estimatedEarn} pts.`
            : 'Add more value to unlock points redemption (max 50% of order total).'}
        </div>
      )}
    </div>
  );
}
