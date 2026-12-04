-- =========================================================================
-- MIGRATION: 002_add_review_media_cloudinary.sql
-- TARGET: review_media table
-- PURPOSE: Store Cloudinary public ID (adab/reviews) alongside media_url
--          for customer product review photo attachments.
-- =========================================================================

ALTER TABLE review_media
ADD COLUMN IF NOT EXISTS media_public_id TEXT;
