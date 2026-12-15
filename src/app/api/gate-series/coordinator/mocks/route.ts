import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import {
  requireGateCoordinator,
  VALID_PAPER_CODES,
  VALID_TRACK_CODES,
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

    const admin = createAdminClient();
    const [{ data: mocks, error: mockErr }, { data: assignments, error: assignErr }] =
      await Promise.all([
        admin
          .from('gate_series_mocks')
          .select('*')
          .order('mock_number', { ascending: true }),
        admin
          .from('gate_series_mock_questions')
          .select(`
            id,
            mock_id,
            paper_code,
            question_id,
            sort_order,
            question:gate_series_question_bank (
              id,
              paper_code,
              subject,
              category,
              question
            )
          `)
          .order('sort_order', { ascending: true }),
      ]);

    if (mockErr) throw mockErr;
    if (assignErr) throw assignErr;

    const filteredAssignments = paper
      ? (assignments || []).filter((a: { paper_code: string }) => a.paper_code === paper.toUpperCase())
      : assignments || [];

    return NextResponse.json({
      mocks: mocks || [],
      assignments: filteredAssignments,
    });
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
    const mockId = String(body.mockId || '').trim();
    const paperCode = String(body.paperCode || '').trim().toUpperCase();
    const questionIds = Array.isArray(body.questionIds)
      ? body.questionIds.map((id: unknown) => String(id).trim()).filter(Boolean)
      : [];

    if (!mockId) {
      return NextResponse.json({ error: 'mockId is required.' }, { status: 400 });
    }
    if (!VALID_PAPER_CODES.has(paperCode) && !VALID_TRACK_CODES.has(paperCode)) {
      return NextResponse.json({ error: `Invalid paperCode "${paperCode}".` }, { status: 400 });
    }

    const admin = createAdminClient();

    // Replace existing assignments for (mockId, paperCode)
    const { error: delErr } = await admin
      .from('gate_series_mock_questions')
      .delete()
      .eq('mock_id', mockId)
      .eq('paper_code', paperCode);

    if (delErr) throw delErr;

    if (questionIds.length > 0) {
      const uniqueIds = Array.from(new Set<string>(questionIds));
      const rows = uniqueIds.map((qid, idx) => ({
        mock_id: mockId,
        paper_code: paperCode,
        question_id: qid,
        sort_order: idx + 1,
      }));
      const { error: insErr } = await admin
        .from('gate_series_mock_questions')
        .insert(rows);
      if (insErr) throw insErr;
    }

    return NextResponse.json({
      success: true,
      mockId,
      paperCode,
      assignedCount: new Set(questionIds).size,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
