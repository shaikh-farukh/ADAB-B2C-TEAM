-- Migration: 008_wishlists_unique_user_id.sql
-- Ensures wishlists.user_id has a UNIQUE constraint so lazy ON CONFLICT (user_id) upserts are atomic.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY(con.conkey)
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'wishlists'
      AND con.contype = 'u'
      AND array_length(con.conkey, 1) = 1
      AND att.attname = 'user_id'
  ) THEN
    ALTER TABLE public.wishlists
      ADD CONSTRAINT wishlists_user_id_key UNIQUE (user_id);
  END IF;
END $$;

