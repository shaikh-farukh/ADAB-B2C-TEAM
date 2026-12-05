-- Migration: 007_step2_persistence_and_sessions.sql
-- Step 2: Persist recently viewed products & search feedback in PostgreSQL,
-- and ensure idempotency_keys & sessions tables/indexes exist.

-- 1. customer_recently_viewed: Persists per-customer recently viewed seller listings
CREATE TABLE IF NOT EXISTS customer_recently_viewed (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    listing_id UUID NOT NULL REFERENCES seller_listings(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(customer_id, listing_id)
);

CREATE INDEX IF NOT EXISTS idx_cust_recent_viewed_customer_time
    ON customer_recently_viewed(customer_id, viewed_at DESC);

-- 2. search_feedback: Persists customer search relevance feedback
CREATE TABLE IF NOT EXISTS search_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query TEXT NOT NULL DEFAULT '',
    clicked_listing_id UUID,
    rating INTEGER DEFAULT 5,
    helpful BOOLEAN,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_feedback_created_at
    ON search_feedback(created_at DESC);

-- 3. Helpful index for user-scoped idempotency lookups
CREATE INDEX IF NOT EXISTS idx_idemp_user_key
    ON idempotency_keys(user_id, key);

