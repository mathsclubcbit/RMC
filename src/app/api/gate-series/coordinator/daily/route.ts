import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import {
  fetchAndPublishDailySet,
  getTodayIST,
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
          options,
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
