import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { normalizePaperCode, VALID_PAPER_CODES } from '@/lib/gate-series';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const paperFilter = (searchParams.get('paper') || 'ALL').trim().toUpperCase();

    const admin = createAdminClient();
    const [{ data: statsRows, error: sErr }, { data: regs, error: rErr }] =
      await Promise.all([
        admin
          .from('gate_series_participant_stats')
          .select('*')
          .order('total_score', { ascending: false })
          .limit(100),
        admin
          .from('gate_series_registrations')
          .select('email, name, roll_no, college, preferred_paper'),
      ]);

    if (sErr) throw sErr;
    if (rErr) throw rErr;

    const regByEmail = new Map(
      (regs || []).map((r: { email: string; name: string; roll_no: string; college: string; preferred_paper: string }) => [
        r.email,
        r,
      ])
    );

    const rows = (statsRows || [])
      .map((s: Record<string, unknown>) => {
        const email = String(s.participant_email || '');
        const reg = regByEmail.get(email);
        const paper = normalizePaperCode(reg?.preferred_paper);
        return {
          email,
          name: reg?.name || email.split('@')[0],
          rollNo: reg?.roll_no || '',
          college: reg?.college || '',
          preferredPaper: paper,
          currentStreak: Number(s.current_streak || 0),
          maxStreak: Number(s.max_streak || 0),
          dailyBaseScore: Number(s.daily_base_score || 0),
          streakBonusScore: Number(s.streak_bonus_score || 0),
          mockScore: Number(s.mock_score || 0),
          totalScore: Number(s.total_score || 0),
        };
      })
      .filter((row: { preferredPaper: string }) => {
        if (paperFilter === 'ALL' || !VALID_PAPER_CODES.has(paperFilter)) return true;
        return row.preferredPaper === paperFilter;
      })
      .map((row: Record<string, unknown>, idx: number) => ({
        rank: idx + 1,
        ...row,
      }));

    return NextResponse.json({ leaderboard: rows });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
