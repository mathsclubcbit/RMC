import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getPaperMockScopes, VALID_PAPER_CODES } from '@/lib/gate-series';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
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
    const { searchParams } = new URL(request.url);
    const paper = String(searchParams.get('paper') || 'CS').trim().toUpperCase();
    if (!VALID_PAPER_CODES.has(paper)) {
      return NextResponse.json({ error: 'Invalid paper code.' }, { status: 400 });
    }

    const email = user.email.trim().toLowerCase();
    const admin = createAdminClient();
    const mockScopes = getPaperMockScopes(paper);

    const [{ data: mock, error: mockErr }, { data: assigned, error: qErr }, { data: attempt }] =
      await Promise.all([
        admin.from('gate_series_mocks').select('*').eq('id', mockId).single(),
        admin
          .from('gate_series_mock_questions')
          .select(`
            id,
            sort_order,
            question:gate_series_question_bank (
              id,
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
          .eq('mock_id', mockId)
          .in('paper_code', mockScopes)
          .order('sort_order', { ascending: true }),
        admin
          .from('gate_series_mock_attempts')
          .select('*')
          .eq('mock_id', mockId)
          .eq('participant_email', email)
          .eq('paper_code', paper)
          .maybeSingle(),
      ]);

    if (mockErr || !mock) {
      return NextResponse.json({ error: 'Mock test not found.' }, { status: 404 });
    }
    if (qErr) throw qErr;

    const alreadyAttempted = Boolean(attempt);
    const questions = (assigned || [])
      .filter((r: { question: unknown }) => Boolean(r.question))
      .map((r: Record<string, unknown>) => {
        const q = r.question as Record<string, unknown>;
        const category = String(q.category || '').trim();
        return {
          questionId: q.id,
          sortOrder: r.sort_order,
          subject: q.subject,
          ...(category ? { category } : {}),
          question: q.question,
          ...(q.image_url ? { imageUrl: q.image_url } : {}),
          options: q.options,
          ...(Array.isArray(q.option_images) && q.option_images.some(Boolean)
            ? { optionImages: q.option_images }
            : {}),
          ...(alreadyAttempted
            ? {
                correctOption: q.correct_option,
                solution: q.solution,
              }
            : {}),
        };
      });

    return NextResponse.json({
      mock: {
        id: mock.id,
        mockNumber: mock.mock_number,
        title: mock.title,
        description: mock.description,
        durationMinutes: mock.duration_minutes,
      },
      paperCode: paper,
      questions,
      attempt: attempt
        ? {
            answers: attempt.answers,
            correctCount: attempt.correct_count,
            wrongCount: attempt.wrong_count,
            unattemptedCount: attempt.unattempted_count,
            score: Number(attempt.score || 0),
            submittedAt: attempt.submitted_at,
          }
        : null,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
