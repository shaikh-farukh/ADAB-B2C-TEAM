-- Migration: 003_phase1_cart_expansion.sql
-- Phase 1 Enterprise Cart Expansion: guest_carts, cart_events, indexes

-- 1. guest_carts: Stores guest shopping carts before user authentication
CREATE TABLE IF NOT EXISTS guest_carts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_token VARCHAR(255) UNIQUE NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '30 days')
);

CREATE INDEX IF NOT EXISTS idx_guest_carts_session_token ON guest_carts(session_token);
CREATE INDEX IF NOT EXISTS idx_guest_carts_expires_at ON guest_carts(expires_at);

-- 2. cart_events: Event audit log for cart actions (bulk adds, merges, clears, checkout validations)
CREATE TABLE IF NOT EXISTS cart_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id UUID,
    user_id UUID,
    action VARCHAR(50) NOT NULL,
    payload JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cart_events_cart_id ON cart_events(cart_id);
CREATE INDEX IF NOT EXISTS idx_cart_events_user_id ON cart_events(user_id);
CREATE INDEX IF NOT EXISTS idx_cart_events_created_at ON cart_events(created_at);

-- 3. Ensure carts and cart_items have performance indexes
CREATE INDEX IF NOT EXISTS idx_carts_session_token ON carts(session_token);
CREATE INDEX IF NOT EXISTS idx_carts_customer_id ON carts(customer_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON cart_items(cart_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_listing_id ON cart_items(listing_id);
