export const IS_GATE_SERIES_LIVE =
  process.env.NEXT_PUBLIC_GATE_SERIES_LIVE === 'true';

export const GATE_PAPERS = [
  { code: 'CS', label: 'CS — Computer Science & IT' },
  { code: 'DA', label: 'DA — Data Science & AI' },
  { code: 'MA', label: 'MA — Mathematics' },
  { code: 'EC', label: 'EC — Electronics & Communication' },
  { code: 'EE', label: 'EE — Electrical Engineering' },
  { code: 'ME', label: 'ME — Mechanical Engineering' },
  { code: 'CE', label: 'CE — Civil Engineering' },
  { code: 'IN', label: 'IN — Instrumentation Engineering' },
  { code: 'ST', label: 'ST — Statistics' },
] as const;

export const GATE_TRACKS = [
  {
    code: 'CS_DA',
    label: 'CS / DA / ST / MA (Discrete, Linear Alg, Calculus, Prob & Stats)',
    papers: ['CS', 'DA', 'ST', 'MA'] as const,
  },
  {
    code: 'EC_EE_ME',
    label: 'EC / EE / ME / CE / IN (Diff Eq, Vector, Complex Analysis)',
    papers: ['EC', 'EE', 'ME', 'CE', 'IN'] as const,
  },
] as const;

export type GatePaperCode = (typeof GATE_PAPERS)[number]['code'];
export type GateTrackCode = (typeof GATE_TRACKS)[number]['code'];
export type QuestionScope = 'GENERAL' | GateTrackCode | GatePaperCode;

export const VALID_PAPER_CODES = new Set<string>(GATE_PAPERS.map((p) => p.code));
export const VALID_TRACK_CODES = new Set<string>(GATE_TRACKS.map((t) => t.code));
export const VALID_QUESTION_SCOPES = new Set<string>([
  'GENERAL',
  ...VALID_TRACK_CODES,
  ...VALID_PAPER_CODES,
]);

export const DAILY_GENERAL_COUNT = 5;
export const DAILY_PAPER_COUNT = 5;

export const DAILY_CORRECT_POINTS = 10;
export const STREAK_BONUS_PER_DAY = 5;

export const MOCK_CORRECT_POINTS = 2;
export const MOCK_WRONG_PENALTY = 0.67;

export function getTrackForPaper(paperCode: string): GateTrackCode | null {
  const code = String(paperCode || '').trim().toUpperCase();
  for (const track of GATE_TRACKS) {
    if ((track.papers as readonly string[]).includes(code)) {
      return track.code;
    }
  }
  return null;
}

export function getPaperFeedScopes(paperCode: string): string[] {
  const code = String(paperCode || '').trim().toUpperCase();
  const track = getTrackForPaper(code);
  return track ? ['GENERAL', track, code] : ['GENERAL', code];
}

export function getPaperMockScopes(paperCode: string): string[] {
  const code = String(paperCode || '').trim().toUpperCase();
  const track = getTrackForPaper(code);
  return track ? [code, track] : [code];
}

/**
 * Normalize a registered preferred_paper string (e.g. "CS — Computer Science & IT")
 * into a 2-letter GATE paper code ("CS"), defaulting to "CS" if custom/unmapped.
 */
export function normalizePaperCode(raw?: string | null): GatePaperCode {
  const value = String(raw || '').trim().toUpperCase();
  if (!value) return 'CS';

  const prefix = value.split(/[\s—-]+/)[0];
  if (VALID_PAPER_CODES.has(prefix)) {
    return prefix as GatePaperCode;
  }

  for (const paper of GATE_PAPERS) {
    if (new RegExp(`\\b${paper.code}\\b`).test(value)) {
      return paper.code;
    }
  }

  return 'CS';
}

export function getTodayIST(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export function getYesterdayIST(todayIso: string): string {
  const [y, m, d] = todayIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}
