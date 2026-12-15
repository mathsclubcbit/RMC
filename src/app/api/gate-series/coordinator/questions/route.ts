import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import {
  requireGateCoordinator,
  validateQuestionInput,
  type RawQuestionInput,
} from '@/lib/gate-series';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!(await requireGateCoordinator(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const paper = searchParams.get('paper');
    const search = (searchParams.get('search') || '').trim().toLowerCase();

    const admin = createAdminClient();
    let query = admin
      .from('gate_series_question_bank')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);

    if (paper && paper !== 'ALL') {
      query = query.eq('paper_code', paper.toUpperCase());
    }

    const { data, error } = await query;
    if (error) throw error;

    const filtered = (data || []).filter((q: { question: string; subject: string; category?: string | null }) => {
      if (!search) return true;
      return (
        q.question.toLowerCase().includes(search) ||
        q.subject.toLowerCase().includes(search) ||
        (q.category || '').toLowerCase().includes(search)
      );
    });

    return NextResponse.json({ questions: filtered });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await requireGateCoordinator(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const defaultScope = body.defaultPaperCode || body.paper_code;
    const rawList: RawQuestionInput[] = Array.isArray(body.questions)
      ? body.questions
      : Array.isArray(body)
        ? body
        : [body];

    if (rawList.length === 0) {
      return NextResponse.json(
        { error: 'Provide at least one question.' },
        { status: 400 }
      );
    }

    const normalizedRows = rawList.map((item, idx) => {
      try {
        return validateQuestionInput(item, defaultScope);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        throw new Error(`Question #${idx + 1}: ${msg}`);
      }
    });

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('gate_series_question_bank')
      .insert(normalizedRows)
      .select();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      insertedCount: (data || []).length,
      questions: data || [],
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await requireGateCoordinator(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Question id is required.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('gate_series_question_bank')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
