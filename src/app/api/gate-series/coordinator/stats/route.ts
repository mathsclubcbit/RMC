import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import {
  GATE_PAPERS,
  GATE_TRACKS,
  getTodayIST,
  normalizePaperCode,
  requireGateCoordinator,
} from '@/lib/gate-series';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!(await requireGateCoordinator(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const today = getTodayIST();

    const [
      { data: registrations },
      { data: qbank },
      { data: todaySubs },
      { data: mockAttempts },
      { data: statsRows },
    ] = await Promise.all([
      admin
        .from('gate_series_registrations')
        .select('email, name, roll_no, college, preferred_paper, created_at')
        .order('created_at', { ascending: false }),
      admin.from('gate_series_question_bank').select('id, paper_code'),
      admin
        .from('gate_series_daily_submissions')
        .select('id, is_correct')
        .eq('question_date', today),
      admin.from('gate_series_mock_attempts').select('id, paper_code, score'),
      admin
        .from('gate_series_participant_stats')
        .select('*')
        .order('total_score', { ascending: false })
        .limit(50),
    ]);

    const paperRegistrations: Record<string, number> = {};
    for (const p of GATE_PAPERS) paperRegistrations[p.code] = 0;
    for (const r of registrations || []) {
      const code = normalizePaperCode(r.preferred_paper);
      paperRegistrations[code] = (paperRegistrations[code] || 0) + 1;
    }

    const bankCounts: Record<string, number> = { GENERAL: 0 };
    for (const t of GATE_TRACKS) bankCounts[t.code] = 0;
    for (const p of GATE_PAPERS) bankCounts[p.code] = 0;
    for (const q of qbank || []) {
      bankCounts[q.paper_code] = (bankCounts[q.paper_code] || 0) + 1;
    }

    const regByEmail = new Map(
      (registrations || []).map((r: { email: string; name: string; roll_no: string; college: string; preferred_paper: string }) => [
        r.email,
        r,
      ])
    );

    const leaderboard = (statsRows || []).map((s: Record<string, unknown>, idx: number) => {
      const reg = regByEmail.get(String(s.participant_email || ''));
      return {
        rank: idx + 1,
        email: s.participant_email,
        name: reg?.name || String(s.participant_email || '').split('@')[0],
        rollNo: reg?.roll_no || '',
        college: reg?.college || '',
        preferredPaper: normalizePaperCode(reg?.preferred_paper),
        currentStreak: s.current_streak,
        maxStreak: s.max_streak,
        dailyBaseScore: Number(s.daily_base_score || 0),
        streakBonusScore: Number(s.streak_bonus_score || 0),
        mockScore: Number(s.mock_score || 0),
        totalScore: Number(s.total_score || 0),
      };
    });

    return NextResponse.json({
      today,
      totalRegistrations: (registrations || []).length,
      totalQuestions: (qbank || []).length,
      todaySubmissionsCount: (todaySubs || []).length,
      todayCorrectCount: (todaySubs || []).filter((s: { is_correct: boolean }) => s.is_correct).length,
      totalMockAttempts: (mockAttempts || []).length,
      paperRegistrations,
      bankCounts,
      recentRegistrations: (registrations || []).slice(0, 20),
      leaderboard,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
