-- Migration: 006_phase6_reviews_support_expansion.sql
-- Phase 6 Enterprise Reviews & Support SLA Expansion

-- 1. review_reactions: Records customer helpfulness upvotes on product reviews (Amazon-style "Was this review helpful?")
CREATE TABLE IF NOT EXISTS review_reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    review_id UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reaction_type VARCHAR(30) DEFAULT 'HELPFUL',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(review_id, customer_id, reaction_type)
);

CREATE INDEX IF NOT EXISTS idx_review_reactions_review_id ON review_reactions(review_id);
CREATE INDEX IF NOT EXISTS idx_review_reactions_customer_id ON review_reactions(customer_id);

-- 2. Add helpful_count and edited_at to reviews table
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS helpful_count INTEGER DEFAULT 0;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 3. Add SLA and team tracking columns to support_tickets
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS sla_deadline TIMESTAMP WITH TIME ZONE;
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS assigned_team VARCHAR(100) DEFAULT 'Senior Support Team';
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS first_response_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE support_tickets ADD COLUMN IF NOT EXISTS expected_resolution_hours INTEGER DEFAULT 24;
