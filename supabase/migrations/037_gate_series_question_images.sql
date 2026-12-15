-- ============================================================
-- Migration 037 -- GATE Series Question Image Support
-- ============================================================

ALTER TABLE public.gate_series_question_bank
  ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS option_images JSONB DEFAULT NULL;
