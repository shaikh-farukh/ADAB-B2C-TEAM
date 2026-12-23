/**
 * Calculate live reward-point redemption limits and order earn estimates.
 * Matches backend & PointsPage rules:
 *  - 1 point = ₹1 discount
 *  - Max 50% of gross order value can be redeemed per checkout
 *  - Earn on order only when 0 points are redeemed (1 pt/₹100 credit, 0.5 pt/₹100 cash/UPI)
 */
export function getRedemptionLimits({ balance = 0, orderTotal = 0, isCredit = false } = {}) {
  const availableBalance = Math.max(0, Math.floor(Number(balance) || 0));
  const gross = Math.max(0, Number(orderTotal) || 0);
  const maxByOrder = Math.floor(gross * 0.5);
  const maxRedeemable = Math.min(availableBalance, maxByOrder);
  const estimatedEarn = isCredit ? Math.floor(gross / 100) : Math.floor(gross * 0.005);

  return {
    availableBalance,
    maxByOrder,
    maxRedeemable,
    estimatedEarn,
  };
}

export function clampRedeemPoints(requested = 0, maxRedeemable = 0) {
  const parsed = Math.floor(Number(requested) || 0);
  const cap = Math.max(0, Math.floor(Number(maxRedeemable) || 0));
  if (parsed <= 0) return 0;
  return Math.min(parsed, cap);
}
