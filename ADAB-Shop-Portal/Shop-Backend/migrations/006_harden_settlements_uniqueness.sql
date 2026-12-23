-- ============================================================================
-- Migration 006: Harden Settlements Uniqueness & Positive Payout Invariants
-- ============================================================================

BEGIN;

-- 1. Prevent any seller_order from ever being included in multiple settlements
CREATE UNIQUE INDEX IF NOT EXISTS uniq_settlement_items_seller_order_id
  ON settlement_items (seller_order_id);

-- 2. Prevent settlement_cycle collisions across batches
CREATE UNIQUE INDEX IF NOT EXISTS uniq_settlements_settlement_cycle
  ON settlements (settlement_cycle);

-- 3. Enforce strictly positive net_payable on settlement batches
ALTER TABLE settlements DROP CONSTRAINT IF EXISTS settlements_net_payable_positive_check;
ALTER TABLE settlements ADD CONSTRAINT settlements_net_payable_positive_check
  CHECK (net_payable > 0);

COMMIT;
