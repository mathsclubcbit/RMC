-- ============================================================
-- Migration 036 -- GATE Series Engine
-- Question Bank, Daily 5+5 Sets, 3 Mock Tests, Scorecard & Streaks
-- ============================================================

-- 1. Question Bank (GENERAL + 9 GATE Papers)
CREATE TABLE IF NOT EXISTS public.gate_series_question_bank (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    paper_code TEXT NOT NULL, -- 'GENERAL' | 'CS' | 'DA' | 'MA' | 'EC' | 'EE' | 'ME' | 'CE' | 'IN' | 'ST'
    subject TEXT NOT NULL,
    category TEXT,            -- optional label; only rendered if non-empty
    question TEXT NOT NULL,
    options JSONB NOT NULL,   -- array of 4 option strings
    correct_option INT NOT NULL CHECK (correct_option >= 0 AND correct_option <= 3),
    solution TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gs_qbank_paper ON public.gate_series_question_bank(paper_code);
CREATE INDEX IF NOT EXISTS idx_gs_qbank_subject ON public.gate_series_question_bank(subject);

-- 2. Daily Published Sets (5 GENERAL + 5 per paper per date)
CREATE TABLE IF NOT EXISTS public.gate_series_daily_sets (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    question_date DATE NOT NULL,
    paper_code TEXT NOT NULL, -- 'GENERAL' or paper code
    question_id UUID NOT NULL REFERENCES public.gate_series_question_bank(id) ON DELETE CASCADE,
    slot_order INT NOT NULL DEFAULT 0,
    published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (question_date, paper_code, question_id)
);

CREATE INDEX IF NOT EXISTS idx_gs_daily_date_paper ON public.gate_series_daily_sets(question_date, paper_code);

-- 3. Daily Submissions
CREATE TABLE IF NOT EXISTS public.gate_series_daily_submissions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    daily_set_id UUID NOT NULL REFERENCES public.gate_series_daily_sets(id) ON DELETE CASCADE,
    participant_email TEXT NOT NULL,
    question_date DATE NOT NULL,
    paper_code TEXT NOT NULL,
    selected_option INT NOT NULL CHECK (selected_option >= 0 AND selected_option <= 3),
    is_correct BOOLEAN NOT NULL,
    points_awarded NUMERIC(10, 2) NOT NULL DEFAULT 0,
    streak_bonus_awarded NUMERIC(10, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (daily_set_id, participant_email)
);

CREATE INDEX IF NOT EXISTS idx_gs_daily_sub_email_date ON public.gate_series_daily_submissions(participant_email, question_date);

-- 4. Fixed 3 Mock Tests
CREATE TABLE IF NOT EXISTS public.gate_series_mocks (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    mock_number INT NOT NULL UNIQUE CHECK (mock_number IN (1, 2, 3)),
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration_minutes INT NOT NULL DEFAULT 60,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.gate_series_mocks (mock_number, title, description, duration_minutes, is_active)
VALUES
    (1, 'GATE Mock Test 1', 'Foundation & Core Concepts Assessment', 60, true),
    (2, 'GATE Mock Test 2', 'Intermediate Problem-Solving & Speed Test', 60, true),
    (3, 'GATE Mock Test 3', 'Full-Difficulty Pre-GATE Simulation', 60, true)
ON CONFLICT (mock_number) DO NOTHING;

-- 5. Mock Test Question Assignments (per mock & per paper)
CREATE TABLE IF NOT EXISTS public.gate_series_mock_questions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    mock_id UUID NOT NULL REFERENCES public.gate_series_mocks(id) ON DELETE CASCADE,
    paper_code TEXT NOT NULL,
    question_id UUID NOT NULL REFERENCES public.gate_series_question_bank(id) ON DELETE CASCADE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (mock_id, paper_code, question_id)
);

CREATE INDEX IF NOT EXISTS idx_gs_mock_q_lookup ON public.gate_series_mock_questions(mock_id, paper_code);

-- 6. Mock Test Attempts (1 attempt per participant, mock, and paper)
CREATE TABLE IF NOT EXISTS public.gate_series_mock_attempts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    mock_id UUID NOT NULL REFERENCES public.gate_series_mocks(id) ON DELETE CASCADE,
    participant_email TEXT NOT NULL,
    paper_code TEXT NOT NULL,
    answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    correct_count INT NOT NULL DEFAULT 0,
    wrong_count INT NOT NULL DEFAULT 0,
    unattempted_count INT NOT NULL DEFAULT 0,
    score NUMERIC(10, 2) NOT NULL DEFAULT 0,
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (mock_id, participant_email, paper_code)
);

-- 7. Participant Scorecard & Streaks
CREATE TABLE IF NOT EXISTS public.gate_series_participant_stats (
    participant_email TEXT PRIMARY KEY,
    current_streak INT NOT NULL DEFAULT 0,
    max_streak INT NOT NULL DEFAULT 0,
    last_active_date DATE,
    daily_base_score NUMERIC(10, 2) NOT NULL DEFAULT 0,
    streak_bonus_score NUMERIC(10, 2) NOT NULL DEFAULT 0,
    mock_score NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total_score NUMERIC(10, 2) NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS (backend uses service_role via createAdminClient)
ALTER TABLE public.gate_series_question_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_series_daily_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_series_daily_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_series_mocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_series_mock_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_series_mock_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_series_participant_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access gs_qbank" ON public.gate_series_question_bank FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
CREATE POLICY "Service role full access gs_daily_sets" ON public.gate_series_daily_sets FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
CREATE POLICY "Service role full access gs_daily_subs" ON public.gate_series_daily_submissions FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
CREATE POLICY "Service role full access gs_mocks" ON public.gate_series_mocks FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
CREATE POLICY "Service role full access gs_mock_qs" ON public.gate_series_mock_questions FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
CREATE POLICY "Service role full access gs_mock_attempts" ON public.gate_series_mock_attempts FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
CREATE POLICY "Service role full access gs_stats" ON public.gate_series_participant_stats FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
