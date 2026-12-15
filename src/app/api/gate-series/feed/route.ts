import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import {
  DAILY_GENERAL_COUNT,
  DAILY_PAPER_COUNT,
  GATE_PAPERS,
  getPaperFeedScopes,
  getPaperMockScopes,
  getTodayIST,
  normalizePaperCode,
  VALID_PAPER_CODES,
} from '@/lib/gate-series';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({
        authenticated: false,
        registered: false,
      });
    }

    const email = user.email.trim().toLowerCase();
    const admin = createAdminClient();

    const { data: registration } = await admin
      .from('gate_series_registrations')
      .select('id, email, name, roll_no, college, preferred_paper')
      .eq('email', email)
      .maybeSingle();

    if (!registration) {
      return NextResponse.json({
        authenticated: true,
        registered: false,
        email,
      });
    }

    const { searchParams } = new URL(request.url);
    const requestedPaper = (searchParams.get('paper') || '').trim().toUpperCase();
    const defaultPaper = normalizePaperCode(registration.preferred_paper);
    const selectedPaper = VALID_PAPER_CODES.has(requestedPaper)
      ? requestedPaper
      : defaultPaper;

    const today = getTodayIST();
    const feedScopes = getPaperFeedScopes(selectedPaper);
    const mockScopes = getPaperMockScopes(selectedPaper);

    const [
      { data: dailyRows },
      { data: subRows },
      { data: mocks },
      { data: mockQRows },
      { data: mockAttempts },
      { data: myStats },
      { data: allStats },
    ] = await Promise.all([
      admin
        .from('gate_series_daily_sets')
        .select(`
          id,
          question_date,
          paper_code,
          slot_order,
          question:gate_series_question_bank (
            id,
            paper_code,
            subject,
            category,
            question,
            image_url,
            options,
            option_images,
            correct_option,
            solution
          )
        `)
        .eq('question_date', today)
        .eq('published', true)
        .in('paper_code', feedScopes)
        .order('paper_code', { ascending: true })
        .order('slot_order', { ascending: true }),
      admin
        .from('gate_series_daily_submissions')
        .select('*')
        .eq('participant_email', email)
        .eq('question_date', today),
      admin
        .from('gate_series_mocks')
        .select('*')
        .eq('is_active', true)
        .order('mock_number', { ascending: true }),
      admin
        .from('gate_series_mock_questions')
        .select('mock_id, id')
        .in('paper_code', mockScopes),
      admin
        .from('gate_series_mock_attempts')
        .select('mock_id, score, correct_count, wrong_count, unattempted_count, submitted_at')
        .eq('participant_email', email)
        .eq('paper_code', selectedPaper),
      admin
        .from('gate_series_participant_stats')
        .select('*')
        .eq('participant_email', email)
        .maybeSingle(),
      admin
        .from('gate_series_participant_stats')
        .select('participant_email, total_score')
        .order('total_score', { ascending: false }),
    ]);

    const subBySetId = new Map(
      (subRows || []).map((s: Record<string, unknown>) => [String(s.daily_set_id), s])
    );

    const allValidDaily = (dailyRows || []).filter(
      (row: { question: unknown }) => Boolean(row.question)
    );
    const generalDaily = allValidDaily
      .filter((r: { paper_code: string }) => r.paper_code === 'GENERAL')
      .slice(0, DAILY_GENERAL_COUNT);
    const paperDaily = allValidDaily
      .filter((r: { paper_code: string }) => r.paper_code === selectedPaper);
    const trackDaily = allValidDaily
      .filter((r: { paper_code: string }) => r.paper_code !== 'GENERAL' && r.paper_code !== selectedPaper);
    const orderedDaily = [
      ...generalDaily,
      ...(paperDaily.length > 0 ? paperDaily : trackDaily).slice(0, DAILY_PAPER_COUNT),
    ];

    const dailyQuestions = orderedDaily
      .map((row: Record<string, unknown>) => {
        const q = row.question as Record<string, unknown>;
        const sub = subBySetId.get(String(row.id)) as Record<string, unknown> | undefined;
        const category = String(q.category || '').trim();

        return {
          dailySetId: row.id,
          scope: row.paper_code,
          slotOrder: row.slot_order,
          subject: q.subject,
          ...(category ? { category } : {}),
          question: q.question,
          ...(q.image_url ? { imageUrl: q.image_url } : {}),
          options: q.options,
          ...(Array.isArray(q.option_images) && q.option_images.some(Boolean)
            ? { optionImages: q.option_images }
            : {}),
          submission: sub
            ? {
                selectedOption: sub.selected_option,
                isCorrect: sub.is_correct,
                pointsAwarded: Number(sub.points_awarded || 0),
                streakBonusAwarded: Number(sub.streak_bonus_awarded || 0),
                correctOption: q.correct_option,
                solution: q.solution,
              }
            : null,
        };
      });

    const mockQCountByMockId = new Map<string, number>();
    for (const mq of mockQRows || []) {
      const mid = String((mq as { mock_id: string }).mock_id);
      mockQCountByMockId.set(mid, (mockQCountByMockId.get(mid) || 0) + 1);
    }

    const attemptByMockId = new Map(
      (mockAttempts || []).map((a: Record<string, unknown>) => [String(a.mock_id), a])
    );

    const mockTests = (mocks || []).map((m: Record<string, unknown>) => {
      const mid = String(m.id);
      const attempt = attemptByMockId.get(mid) as Record<string, unknown> | undefined;
      return {
        id: mid,
        mockNumber: m.mock_number,
        title: m.title,
        description: m.description,
        durationMinutes: m.duration_minutes,
        questionCount: mockQCountByMockId.get(mid) || 0,
        attempt: attempt
          ? {
              score: Number(attempt.score || 0),
              correctCount: attempt.correct_count,
              wrongCount: attempt.wrong_count,
              unattemptedCount: attempt.unattempted_count,
              submittedAt: attempt.submitted_at,
            }
          : null,
      };
    });

    const rankIdx = (allStats || []).findIndex(
      (s: { participant_email: string }) => s.participant_email === email
    );

    return NextResponse.json({
      authenticated: true,
      registered: true,
      today,
      papers: GATE_PAPERS,
      preferredPaper: defaultPaper,
      selectedPaper,
      participant: {
        name: registration.name,
        email: registration.email,
        rollNo: registration.roll_no,
        college: registration.college,
      },
      scorecard: {
        rank: rankIdx >= 0 ? rankIdx + 1 : null,
        totalParticipants: (allStats || []).length,
        currentStreak: Number(myStats?.current_streak || 0),
        maxStreak: Number(myStats?.max_streak || 0),
        dailyBaseScore: Number(myStats?.daily_base_score || 0),
        streakBonusScore: Number(myStats?.streak_bonus_score || 0),
        mockScore: Number(myStats?.mock_score || 0),
        totalScore: Number(myStats?.total_score || 0),
      },
      dailyQuestions,
      mockTests,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
