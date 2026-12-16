import { createAdminClient } from '@/lib/supabase/server';
import {
  DAILY_GENERAL_COUNT,
  DAILY_PAPER_COUNT,
  GATE_PAPERS,
  GATE_TRACKS,
  type QuestionScope,
} from './constants';

interface BankQuestionMinimal {
  id: string;
  paper_code: QuestionScope;
  created_at: string;
}

export interface DailyPublishReport {
  date: string;
  generalCount: number;
  trackCounts: Record<string, number>;
  paperCounts: Record<string, number>;
  totalInserted: number;
  warnings: string[];
}

function selectQuestionsForScope(
  pool: BankQuestionMinimal[],
  usedIds: Set<string>,
  needed: number
): BankQuestionMinimal[] {
  const unused = pool.filter((q) => !usedIds.has(q.id));
  if (unused.length >= needed) {
    return unused.slice(0, needed);
  }
  const usedFallback = pool.filter((q) => usedIds.has(q.id));
  return [...unused, ...usedFallback].slice(0, needed);
}

/**
 * Modular 5+5 Daily Question Fetcher & 1-Click Publisher:
 * - Picks 5 GENERAL (Aptitude) questions
 * - Picks 5 per shared track (CS_DA, EC_EE_ME)
 * - Also picks up to 5 for any individual paper_code that has bank questions
 */
export async function fetchAndPublishDailySet(
  targetDate: string,
  options?: { replaceExisting?: boolean }
): Promise<DailyPublishReport> {
  const admin = createAdminClient();
  const replaceExisting = options?.replaceExisting ?? true;

  const [{ data: bankRows, error: bankErr }, { data: historyRows, error: histErr }] =
    await Promise.all([
      admin
        .from('gate_series_question_bank')
        .select('id, paper_code, created_at')
        .order('created_at', { ascending: true }),
      admin
        .from('gate_series_daily_sets')
        .select('question_id, question_date')
        .neq('question_date', targetDate),
    ]);

  if (bankErr) throw new Error(bankErr.message);
  if (histErr) throw new Error(histErr.message);

  const usedIds = new Set<string>(
    (historyRows || []).map((r: { question_id: string }) => r.question_id)
  );

  const byScope = new Map<string, BankQuestionMinimal[]>();
  for (const row of (bankRows || []) as BankQuestionMinimal[]) {
    if (!byScope.has(row.paper_code)) byScope.set(row.paper_code, []);
    byScope.get(row.paper_code)!.push(row);
  }

  const rowsToInsert: Array<{
    question_date: string;
    paper_code: string;
    question_id: string;
    slot_order: number;
    published: boolean;
  }> = [];
  const warnings: string[] = [];

  // 1. Pick 5 GENERAL (Aptitude) questions
  const generalPool = byScope.get('GENERAL') || [];
  const pickedGeneral = selectQuestionsForScope(
    generalPool,
    usedIds,
    DAILY_GENERAL_COUNT
  );
  if (pickedGeneral.length < DAILY_GENERAL_COUNT) {
    warnings.push(
      `GENERAL (Aptitude) bank has ${pickedGeneral.length}/${DAILY_GENERAL_COUNT} questions available.`
    );
  }
  pickedGeneral.forEach((q, idx) => {
    rowsToInsert.push({
      question_date: targetDate,
      paper_code: 'GENERAL',
      question_id: q.id,
      slot_order: idx + 1,
      published: true,
    });
  });

  // 2. Pick 5 questions per shared track (CS_DA, EC_EE_ME)
  const trackCounts: Record<string, number> = {};
  for (const track of GATE_TRACKS) {
    const pool = byScope.get(track.code) || [];
    const picked = selectQuestionsForScope(pool, usedIds, DAILY_PAPER_COUNT);
    trackCounts[track.code] = picked.length;
    if (picked.length < DAILY_PAPER_COUNT) {
      warnings.push(
        `${track.code} track bank has ${picked.length}/${DAILY_PAPER_COUNT} questions available.`
      );
    }
    picked.forEach((q, idx) => {
      rowsToInsert.push({
        question_date: targetDate,
        paper_code: track.code,
        question_id: q.id,
        slot_order: idx + 1,
        published: true,
      });
    });
  }

  // 3. Also pick up to 5 for any individual paper_code that has questions in the bank
  const paperCounts: Record<string, number> = {};
  for (const paper of GATE_PAPERS) {
    const pool = byScope.get(paper.code) || [];
    if (pool.length === 0) {
      paperCounts[paper.code] = 0;
      continue;
    }
    const picked = selectQuestionsForScope(pool, usedIds, DAILY_PAPER_COUNT);
    paperCounts[paper.code] = picked.length;
    picked.forEach((q, idx) => {
      rowsToInsert.push({
        question_date: targetDate,
        paper_code: paper.code,
        question_id: q.id,
        slot_order: idx + 1,
        published: true,
      });
    });
  }

  if (replaceExisting) {
    const { error: delErr } = await admin
      .from('gate_series_daily_sets')
      .delete()
      .eq('question_date', targetDate);
    if (delErr) throw new Error(delErr.message);
  }

  if (rowsToInsert.length > 0) {
    const { error: insErr } = await admin
      .from('gate_series_daily_sets')
      .upsert(rowsToInsert, {
        onConflict: 'question_date,paper_code,question_id',
        ignoreDuplicates: false,
      });
    if (insErr) throw new Error(insErr.message);
  }

  return {
    date: targetDate,
    generalCount: pickedGeneral.length,
    trackCounts,
    paperCounts,
    totalInserted: rowsToInsert.length,
    warnings,
  };
}
