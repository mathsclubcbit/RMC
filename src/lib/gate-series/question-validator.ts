import {
  VALID_PAPER_CODES,
  VALID_QUESTION_SCOPES,
  type QuestionScope,
} from './constants';

export interface RawQuestionInput {
  paper_code?: string;
  paper?: string;
  scope?: string;
  subject?: string;
  category?: string | null;
  question?: string;
  options?: unknown;
  correct_option?: unknown;
  correctOption?: unknown;
  solution?: string;
}

export interface NormalizedQuestionRow {
  paper_code: QuestionScope;
  subject: string;
  category: string | null;
  question: string;
  options: [string, string, string, string];
  correct_option: number;
  solution: string;
}

export function normalizeQuestionScope(raw?: string): QuestionScope {
  const val = String(raw || 'GENERAL').trim().toUpperCase();
  if (val === 'GENERAL' || val === 'ALL' || val === 'COMMON' || val === 'APTITUDE') {
    return 'GENERAL';
  }
  if (val === 'CS_DA' || val === 'CS_IT_DSAI' || val === 'CS/IT/DSAI') {
    return 'CS_DA';
  }
  if (val === 'EC_EE_ME' || val === 'ECE_EEE_MECH' || val === 'ECE/EEE/MECH') {
    return 'EC_EE_ME';
  }
  if (VALID_QUESTION_SCOPES.has(val)) return val as QuestionScope;

  const prefix = val.split(/[\s—-]+/)[0];
  if (VALID_PAPER_CODES.has(prefix)) return prefix as QuestionScope;
  throw new Error(
    `Invalid paper_code "${raw}". Use GENERAL, CS_DA, EC_EE_ME, or a valid paper code.`
  );
}

function parseCorrectOption(raw: unknown, options: string[]): number {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 3) {
    return raw;
  }
  const str = String(raw ?? '').trim().toUpperCase();
  if (/^[0-3]$/.test(str)) return Number(str);
  if (str === 'A') return 0;
  if (str === 'B') return 1;
  if (str === 'C') return 2;
  if (str === 'D') return 3;

  // Match by option text if provided
  const textIdx = options.findIndex((opt) => opt.trim().toUpperCase() === str);
  if (textIdx >= 0) return textIdx;

  throw new Error(`Invalid correct_option "${String(raw)}". Expected 0-3 or A-D.`);
}

export function validateQuestionInput(
  input: RawQuestionInput,
  defaultScope?: string
): NormalizedQuestionRow {
  const scopeRaw = input.paper_code || input.paper || input.scope || defaultScope || 'GENERAL';
  const paper_code = normalizeQuestionScope(scopeRaw);

  const question = String(input.question || '').trim();
  if (!question) {
    throw new Error('Question text is required.');
  }

  const subject = String(input.subject || '').trim();
  if (!subject) {
    throw new Error('Subject is required.');
  }

  if (!Array.isArray(input.options) || input.options.length !== 4) {
    throw new Error('Exactly 4 options are required.');
  }

  const options = input.options.map((o) => String(o ?? '').trim());
  if (options.some((o) => !o)) {
    throw new Error('All 4 options must be non-empty.');
  }

  const rawCorrect = input.correct_option !== undefined ? input.correct_option : input.correctOption;
  const correct_option = parseCorrectOption(rawCorrect, options);

  const rawCategory = String(input.category ?? '').trim();
  const category = rawCategory.length > 0 ? rawCategory : null;

  const solution = String(input.solution || '').trim();

  return {
    paper_code,
    subject,
    category,
    question,
    options: options as [string, string, string, string],
    correct_option,
    solution,
  };
}
