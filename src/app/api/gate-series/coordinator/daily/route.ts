import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import {
  fetchAndPublishDailySet,
  getTodayIST,
  normalizeQuestionScope,
  requireGateCoordinator,
} from '@/lib/gate-series';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!(await requireGateCoordinator(request))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date') || getTodayIST();

    const admin = createAdminClient();
    const { data, error } = await admin
      .from('gate_series_daily_sets')
      .select(`
        id,
        question_date,
        paper_code,
        slot_order,
        published,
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
      .eq('question_date', date)
      .order('paper_code', { ascending: true })
      .order('slot_order', { ascending: true });

    if (error) throw error;

    return NextResponse.json({
      date,
      items: data || [],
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
    const date = String(body.date || getTodayIST()).trim();

    if (body.mode === 'manual') {
      const scope = normalizeQuestionScope(String(body.scope || 'GENERAL'));
      const rawIds: unknown[] = Array.isArray(body.questionIds) ? body.questionIds : [];
      const questionIds = Array.from(
        new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
      );

      if (questionIds.length === 0 || questionIds.length > 5) {
        return NextResponse.json(
          { error: 'Select between 1 and 5 questions for manual assignment.' },
          { status: 400 }
        );
      }

      const admin = createAdminClient();
      const { data: validRows, error: vErr } = await admin
        .from('gate_series_question_bank')
        .select('id')
        .in('id', questionIds);
      if (vErr) throw vErr;

      const validSet = new Set((validRows || []).map((r: { id: string }) => r.id));
      const missing = questionIds.filter((id) => !validSet.has(id));
      if (missing.length > 0) {
        return NextResponse.json(
          { error: `Some selected questions were not found: ${missing.join(', ')}` },
          { status: 400 }
        );
      }

      const { error: delErr } = await admin
        .from('gate_series_daily_sets')
        .delete()
        .eq('question_date', date)
        .eq('paper_code', scope);
      if (delErr) throw delErr;

      const rows = questionIds.map((qid, idx) => ({
        question_date: date,
        paper_code: scope,
        question_id: qid,
        slot_order: idx + 1,
        published: true,
      }));

      const { error: insErr } = await admin
        .from('gate_series_daily_sets')
        .insert(rows);
      if (insErr) throw insErr;

      return NextResponse.json({
        success: true,
        manual: { date, scope, count: rows.length },
      });
    }

    const replaceExisting = body.replaceExisting !== false;

    const report = await fetchAndPublishDailySet(date, { replaceExisting });
    return NextResponse.json({
      success: true,
      report,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
