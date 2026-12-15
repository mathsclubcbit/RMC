import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import {
  getPaperMockScopes,
  MOCK_CORRECT_POINTS,
  MOCK_WRONG_PENALTY,
  VALID_PAPER_CODES,
} from '@/lib/gate-series';

export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ mockId: string }> }
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { mockId } = await params;
    const body = await request.json().catch(() => ({}));
    const paperCode = String(body.paperCode || '').trim().toUpperCase();
    const answers = (body.answers && typeof body.answers === 'object' ? body.answers : {}) as Record<
      string,
      number
    >;

    if (!VALID_PAPER_CODES.has(paperCode)) {
      return NextResponse.json({ error: 'Invalid paperCode.' }, { status: 400 });
    }

    const email = user.email.trim().toLowerCase();
    const admin = createAdminClient();
    const mockScopes = getPaperMockScopes(paperCode);

    const [{ data: existing }, { data: assigned, error: qErr }] = await Promise.all([
      admin
        .from('gate_series_mock_attempts')
        .select('id')
        .eq('mock_id', mockId)
        .eq('participant_email', email)
        .eq('paper_code', paperCode)
        .maybeSingle(),
      admin
        .from('gate_series_mock_questions')
        .select(`
          question:gate_series_question_bank (
            id,
            correct_option,
            solution
          )
        `)
        .eq('mock_id', mockId)
        .in('paper_code', mockScopes),
    ]);

    if (existing) {
      return NextResponse.json(
        { error: `You have already attempted this mock test for ${paperCode}.` },
        { status: 409 }
      );
    }
    if (qErr) throw qErr;
    if (!assigned || assigned.length === 0) {
      return NextResponse.json(
        { error: 'No questions assigned to this mock test yet.' },
        { status: 400 }
      );
    }

    let correctCount = 0;
    let wrongCount = 0;
    let unattemptedCount = 0;
    const review: Record<string, { correctOption: number; solution: string }> = {};

    for (const row of assigned) {
      const q = (row as { question: unknown }).question as {
        id: string;
        correct_option: number;
        solution: string;
      } | null;
      if (!q) continue;

      review[q.id] = {
        correctOption: q.correct_option,
        solution: q.solution,
      };

      const rawAns = answers[q.id];
      if (rawAns === undefined || rawAns === null || rawAns === -1) {
        unattemptedCount += 1;
        continue;
      }
      const parsedAns = parseInt(String(rawAns), 10);
      if (Number.isNaN(parsedAns) || parsedAns < 0 || parsedAns > 3) {
        unattemptedCount += 1;
        continue;
      }

      if (parsedAns === q.correct_option) {
        correctCount += 1;
      } else {
        wrongCount += 1;
      }
    }

    const score = Number(
      (correctCount * MOCK_CORRECT_POINTS - wrongCount * MOCK_WRONG_PENALTY).toFixed(2)
    );

    const { error: insErr } = await admin.from('gate_series_mock_attempts').insert({
      mock_id: mockId,
      participant_email: email,
      paper_code: paperCode,
      answers,
      correct_count: correctCount,
      wrong_count: wrongCount,
      unattempted_count: unattemptedCount,
      score,
    });

    if (insErr) {
      if (insErr.code === '23505') {
        return NextResponse.json(
          { error: `You have already attempted this mock test for ${paperCode}.` },
          { status: 409 }
        );
      }
      throw insErr;
    }

    // Recompute total mock score from all attempts for this participant
    const [{ data: allAttempts }, { data: prevStats }] = await Promise.all([
      admin
        .from('gate_series_mock_attempts')
        .select('score')
        .eq('participant_email', email),
      admin
        .from('gate_series_participant_stats')
        .select('*')
        .eq('participant_email', email)
        .maybeSingle(),
    ]);

    const newMockScore = Number(
      (allAttempts || [])
        .reduce((sum: number, a: { score: number }) => sum + Number(a.score || 0), 0)
        .toFixed(2)
    );
    const dailyBase = Number(prevStats?.daily_base_score || 0);
    const streakBonus = Number(prevStats?.streak_bonus_score || 0);
    const totalScore = Number((dailyBase + streakBonus + newMockScore).toFixed(2));

    await admin.from('gate_series_participant_stats').upsert(
      {
        participant_email: email,
        current_streak: Number(prevStats?.current_streak || 0),
        max_streak: Number(prevStats?.max_streak || 0),
        last_active_date: prevStats?.last_active_date || null,
        daily_base_score: dailyBase,
        streak_bonus_score: streakBonus,
        mock_score: newMockScore,
        total_score: totalScore,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'participant_email', ignoreDuplicates: false }
    );

    return NextResponse.json({
      success: true,
      attempt: {
        correctCount,
        wrongCount,
        unattemptedCount,
        score,
      },
      review,
      scorecard: {
        dailyBaseScore: dailyBase,
        streakBonusScore: streakBonus,
        mockScore: newMockScore,
        totalScore,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
