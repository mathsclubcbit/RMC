import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import {
  DAILY_CORRECT_POINTS,
  getTodayIST,
  getYesterdayIST,
  STREAK_BONUS_PER_DAY,
} from '@/lib/gate-series';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const email = user.email.trim().toLowerCase();
    const body = await request.json().catch(() => ({}));
    const dailySetId = String(body.dailySetId || '').trim();
    const parsedOption = parseInt(String(body.selectedOption ?? ''), 10);

    if (!dailySetId || Number.isNaN(parsedOption) || parsedOption < 0 || parsedOption > 3) {
      return NextResponse.json(
        { error: 'Valid dailySetId and selectedOption (0-3) are required.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const today = getTodayIST();
    const yesterday = getYesterdayIST(today);

    const { data: dailyRow, error: dqErr } = await admin
      .from('gate_series_daily_sets')
      .select(`
        id,
        question_date,
        paper_code,
        question:gate_series_question_bank (
          id,
          correct_option,
          solution
        )
      `)
      .eq('id', dailySetId)
      .single();

    if (dqErr || !dailyRow || !dailyRow.question) {
      return NextResponse.json({ error: 'Daily question not found.' }, { status: 404 });
    }

    if (dailyRow.question_date !== today) {
      return NextResponse.json(
        { error: 'This question is not active today.' },
        { status: 400 }
      );
    }

    const { data: existingSub } = await admin
      .from('gate_series_daily_submissions')
      .select('id')
      .eq('daily_set_id', dailySetId)
      .eq('participant_email', email)
      .maybeSingle();

    if (existingSub) {
      return NextResponse.json(
        { error: 'You have already submitted this question.' },
        { status: 409 }
      );
    }

    const q = dailyRow.question as unknown as {
      id: string;
      correct_option: number;
      solution: string;
    };
    const isCorrect = parsedOption === q.correct_option;
    const pointsAwarded = isCorrect ? DAILY_CORRECT_POINTS : 0;

    // Compute streak update (awarded once per day on first daily submission)
    const { data: prevStats } = await admin
      .from('gate_series_participant_stats')
      .select('*')
      .eq('participant_email', email)
      .maybeSingle();

    const prevLastDate = prevStats?.last_active_date ? String(prevStats.last_active_date) : null;
    let currentStreak = Number(prevStats?.current_streak || 0);
    let maxStreak = Number(prevStats?.max_streak || 0);
    let streakBonusAwarded = 0;

    if (prevLastDate !== today) {
      currentStreak = prevLastDate === yesterday ? currentStreak + 1 : 1;
      maxStreak = Math.max(maxStreak, currentStreak);
      streakBonusAwarded = currentStreak * STREAK_BONUS_PER_DAY;
    }

    const { error: subErr } = await admin.from('gate_series_daily_submissions').insert({
      daily_set_id: dailySetId,
      participant_email: email,
      question_date: today,
      paper_code: dailyRow.paper_code,
      selected_option: parsedOption,
      is_correct: isCorrect,
      points_awarded: pointsAwarded,
      streak_bonus_awarded: streakBonusAwarded,
    });

    if (subErr) {
      if (subErr.code === '23505') {
        return NextResponse.json(
          { error: 'You have already submitted this question.' },
          { status: 409 }
        );
      }
      throw subErr;
    }

    const newDailyBase = Number(prevStats?.daily_base_score || 0) + pointsAwarded;
    const newStreakBonus = Number(prevStats?.streak_bonus_score || 0) + streakBonusAwarded;
    const mockScore = Number(prevStats?.mock_score || 0);
    const totalScore = Number((newDailyBase + newStreakBonus + mockScore).toFixed(2));

    await admin.from('gate_series_participant_stats').upsert(
      {
        participant_email: email,
        current_streak: currentStreak,
        max_streak: maxStreak,
        last_active_date: today,
        daily_base_score: newDailyBase,
        streak_bonus_score: newStreakBonus,
        mock_score: mockScore,
        total_score: totalScore,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'participant_email', ignoreDuplicates: false }
    );

    return NextResponse.json({
      success: true,
      isCorrect,
      correctOption: q.correct_option,
      solution: q.solution,
      pointsAwarded,
      streakBonusAwarded,
      scorecard: {
        currentStreak,
        maxStreak,
        dailyBaseScore: newDailyBase,
        streakBonusScore: newStreakBonus,
        mockScore,
        totalScore,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
