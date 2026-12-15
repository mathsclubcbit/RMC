import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  GATE_TRACKS,
  getPaperFeedScopes,
  normalizePaperCode,
} from '@/lib/gate-series/constants';
import {
  normalizeQuestionScope,
  validateQuestionInput,
} from '@/lib/gate-series/question-validator';

const mockUpsertDaily = vi.fn().mockResolvedValue({ error: null });
const mockDeleteDaily = vi.fn().mockResolvedValue({ error: null });
const mockBankRows: Array<{ id: string; paper_code: string; created_at: string }> = [];

vi.mock('@/lib/supabase/server', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === 'gate_series_question_bank') {
        return {
          select: () => ({
            order: async () => ({ data: mockBankRows, error: null }),
          }),
        };
      }
      if (table === 'gate_series_daily_sets') {
        return {
          select: () => ({
            neq: async () => ({ data: [], error: null }),
          }),
          delete: () => ({
            eq: mockDeleteDaily,
          }),
          upsert: mockUpsertDaily,
        };
      }
      return {};
    },
  }),
}));

import { fetchAndPublishDailySet } from '@/lib/gate-series/daily-fetcher';

describe('GATE Series Engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBankRows.length = 0;
  });

  it('normalizes registered paper strings into 2-letter codes', () => {
    expect(normalizePaperCode('CS — Computer Science & IT')).toBe('CS');
    expect(normalizePaperCode('DA — Data Science & AI')).toBe('DA');
    expect(normalizePaperCode('ma')).toBe('MA');
    expect(normalizePaperCode('Unknown Custom')).toBe('CS');
  });

  it('validates question input with optional category and letter/index correct_option', () => {
    const q1 = validateQuestionInput({
      paper_code: 'GENERAL',
      subject: 'Aptitude',
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correct_option: 'B',
      solution: '2 + 2 = 4',
    });
    expect(q1.correct_option).toBe(1);
    expect(q1.category).toBeNull();

    const q2 = validateQuestionInput({
      paper_code: 'CS',
      subject: 'Algorithms',
      category: 'Dynamic Programming',
      question: 'Time complexity of binary search?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correct_option: 1,
      solution: 'Halves search space each step.',
    });
    expect(q2.category).toBe('Dynamic Programming');
    expect(q2.paper_code).toBe('CS');
  });

  it('maps individual papers to shared subject tracks and normalizes aliases', () => {
    expect(getPaperFeedScopes('CS')).toEqual(['GENERAL', 'CS_DA', 'CS']);
    expect(getPaperFeedScopes('DA')).toEqual(['GENERAL', 'CS_DA', 'DA']);
    expect(getPaperFeedScopes('EC')).toEqual(['GENERAL', 'EC_EE_ME', 'EC']);
    expect(getPaperFeedScopes('EE')).toEqual(['GENERAL', 'EC_EE_ME', 'EE']);
    expect(getPaperFeedScopes('ME')).toEqual(['GENERAL', 'EC_EE_ME', 'ME']);
    expect(normalizeQuestionScope('CS_IT_DSAI')).toBe('CS_DA');
    expect(normalizeQuestionScope('ECE/EEE/MECH')).toBe('EC_EE_ME');
    expect(normalizeQuestionScope('APTITUDE')).toBe('GENERAL');
  });

  it('publishes 5 GENERAL + 5 per shared track in 1-click daily fetcher', async () => {
    for (let i = 0; i < 6; i++) {
      mockBankRows.push({
        id: `gen-${i}`,
        paper_code: 'GENERAL',
        created_at: `2026-12-0${i + 1}T00:00:00Z`,
      });
    }
    for (const track of GATE_TRACKS) {
      for (let i = 0; i < 6; i++) {
        mockBankRows.push({
          id: `${track.code}-${i}`,
          paper_code: track.code,
          created_at: `2026-12-0${i + 1}T00:00:00Z`,
        });
      }
    }

    const report = await fetchAndPublishDailySet('2026-12-15');
    expect(report.generalCount).toBe(5);
    expect(report.trackCounts.CS_DA).toBe(5);
    expect(report.trackCounts.EC_EE_ME).toBe(5);
    expect(report.totalInserted).toBe(5 + GATE_TRACKS.length * 5);
    expect(report.warnings).toHaveLength(0);
    expect(mockDeleteDaily).toHaveBeenCalledWith('question_date', '2026-12-15');
    expect(mockUpsertDaily).toHaveBeenCalledTimes(1);
  });
});
