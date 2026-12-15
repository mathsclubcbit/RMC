-- ============================================================
-- Migration 035 -- GATE Series Registrations
-- Stores Google-authenticated registrations for /gate-series/register
-- ============================================================

CREATE TABLE IF NOT EXISTS public.gate_series_registrations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    roll_no TEXT NOT NULL,
    college TEXT NOT NULL,
    preferred_paper TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gate_series_reg_email
    ON public.gate_series_registrations(email);

CREATE INDEX IF NOT EXISTS idx_gate_series_reg_paper
    ON public.gate_series_registrations(preferred_paper);

ALTER TABLE public.gate_series_registrations ENABLE ROW LEVEL SECURITY;

-- Service role has full backend access
CREATE POLICY "Service role full access to gate_series_registrations"
    ON public.gate_series_registrations
    FOR ALL
    USING (auth.jwt() ->> 'role' = 'service_role');

-- Authenticated users can read their own registration
CREATE POLICY "Users can view own gate_series_registration"
    ON public.gate_series_registrations
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);
