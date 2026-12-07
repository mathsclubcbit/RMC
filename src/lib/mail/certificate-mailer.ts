import {
  batchUpdateCertificateMailStatus,
  getAllCertificateRows,
  getVerificationUrl,
} from '@/lib/certificates';
import type { CertificateSheetRow } from '@/types/certificate';
import {
  getMailProvider,
  listMailProviders,
  type MailMessage,
  type MailProviderId,
  type MailProviderInfo,
} from './providers';
import {
  listCertificateMailTemplates,
  renderCertificateMail,
} from './templates';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_MAIL_BATCH_SIZE = 50;

export interface MailEventSummary {
  key: string;
  templateName: string;
  eventName: string;
  total: number;
  active: number;
  pending: number;
  sent: number;
  failed: number;
  sending: number;
  uninitialized: number;
  missingEmail: number;
  missingCertificateUrl: number;
}

export interface MailParticipantItem {
  rowNumber: number;
  certificateId: string;
  participantName: string;
  email: string;
  eventName: string;
  certificateUrl: string;
  status: string;
  mailStatus: string;
  sendable: boolean;
  invalidReason?: string;
}

export interface MailOverviewResult {
  spreadsheetId: string;
  events: MailEventSummary[];
  providers: MailProviderInfo[];
  templates: Array<{ key: string; label: string; description: string }>;
  participants: MailParticipantItem[];
  samplePreview: {
    certificateId: string;
    participantName: string;
    email: string;
    eventName: string;
    certificateUrl: string;
    verificationUrl: string;
    subject: string;
    html: string;
  } | null;
}

export interface InitializeMailStatusResult {
  initializedCount: number;
  totalMatchingRows: number;
}

export interface BatchRecipientOutcome {
  rowNumber: number;
  certificateId: string;
  participantName: string;
  email: string;
  eventName: string;
  certificateUrl: string;
  status: 'sent' | 'failed' | 'reverted' | 'skipped';
  mailStatus: '0' | '1' | '-1';
  messageId?: string;
  error?: string;
}

export interface SendBatchOptions {
  providerId: MailProviderId;
  eventKey?: string;
  templateOverride?: string;
  batchSize?: number;
  includeFailed?: boolean;
  dryRun?: boolean;
  testEmail?: string;
  spreadsheetId?: string;
}

export interface SendBatchResult {
  provider: MailProviderId;
  eventKey: string;
  dryRun: boolean;
  testMode: boolean;
  attempted: number;
  sentCount: number;
  failedCount: number;
  revertedCount: number;
  remainingPending: number;
  quotaExceeded: boolean;
  outcomes: BatchRecipientOutcome[];
}

function getEventKey(row: CertificateSheetRow): string {
  return (row.record.templateName || row.record.eventName || 'generic-certificate').trim();
}

function matchesEventFilter(row: CertificateSheetRow, eventKey?: string): boolean {
  if (!eventKey || eventKey === 'ALL') return true;
  const target = eventKey.trim().toLowerCase();
  return (
    row.record.templateName.trim().toLowerCase() === target ||
    row.record.eventName.trim().toLowerCase() === target
  );
}

function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

function isSendableRow(row: CertificateSheetRow): boolean {
  const status = String(row.record.status || '').trim().toUpperCase();
  if (status !== 'ACTIVE') return false;
  if (!isValidEmail(row.record.email)) return false;
  if (!row.record.certificateUrl.trim()) return false;
  return true;
}

/**
 * Summarize certificate rows by event/template and mail_status, plus provider info.
 */
export async function getCertificateMailOverview(options?: {
  eventKey?: string;
  templateOverride?: string;
  spreadsheetId?: string;
}): Promise<MailOverviewResult> {
  const spreadsheetId =
    options?.spreadsheetId ||
    process.env.GOOGLE_CERTIFICATES_SHEET_ID ||
    process.env.GOOGLE_SHEET_ID ||
    '';

  const rows = await getAllCertificateRows(spreadsheetId || undefined);
  const byKey = new Map<string, MailEventSummary>();

  for (const row of rows) {
    const key = getEventKey(row);
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        templateName: row.record.templateName || 'generic-certificate',
        eventName: row.record.eventName || key,
        total: 0,
        active: 0,
        pending: 0,
        sent: 0,
        failed: 0,
        sending: 0,
        uninitialized: 0,
        missingEmail: 0,
        missingCertificateUrl: 0,
      });
    }

    const summary = byKey.get(key)!;
    summary.total += 1;

    const isActive =
      String(row.record.status || '').trim().toUpperCase() === 'ACTIVE';
    if (isActive) summary.active += 1;

    if (!isValidEmail(row.record.email)) summary.missingEmail += 1;
    if (!row.record.certificateUrl.trim()) summary.missingCertificateUrl += 1;

    const ms = (row.record.mailStatus || '').trim();
    if (ms === '') summary.uninitialized += 1;
    else if (ms === '0') summary.pending += 1;
    else if (ms === '1') summary.sent += 1;
    else if (ms === '-1') summary.failed += 1;
    else if (ms === 'SENDING') summary.sending += 1;
  }

  const targetKey = options?.eventKey || 'equiz-certificate';
  const matchingRows = rows.filter((r) => matchesEventFilter(r, targetKey));
  const participants: MailParticipantItem[] = matchingRows.map((r) => {
    const certStatus = String(r.record.status || '').trim().toUpperCase();
    const hasEmail = isValidEmail(r.record.email);
    const hasUrl = Boolean(r.record.certificateUrl.trim());
    let invalidReason: string | undefined;
    if (certStatus !== 'ACTIVE') invalidReason = `Certificate ${certStatus || 'INACTIVE'}`;
    else if (!hasEmail) invalidReason = 'Invalid or missing email';
    else if (!hasUrl) invalidReason = 'Missing Drive link';

    return {
      rowNumber: r.rowNumber,
      certificateId: r.record.certificateId,
      participantName: r.record.participantName,
      email: r.record.email,
      eventName: r.record.eventName,
      certificateUrl: r.record.certificateUrl,
      status: certStatus,
      mailStatus: (r.record.mailStatus || '').trim(),
      sendable: !invalidReason,
      ...(invalidReason ? { invalidReason } : {}),
    };
  });

  const sampleRow =
    matchingRows.find(isSendableRow) ||
    matchingRows[0] ||
    rows.find(isSendableRow) ||
    rows[0];

  let samplePreview: MailOverviewResult['samplePreview'] = null;
  if (sampleRow) {
    const verificationUrl = getVerificationUrl(sampleRow.record.certificateId);
    const rendered = renderCertificateMail({
      certificateId: sampleRow.record.certificateId,
      templateName:
        options?.templateOverride ||
        sampleRow.record.templateName ||
        'equiz-certificate',
      participantName: sampleRow.record.participantName,
      email: sampleRow.record.email,
      eventName: sampleRow.record.eventName || 'National Level E-Quiz',
      certificateUrl:
        sampleRow.record.certificateUrl || verificationUrl,
      verificationUrl,
      dateIssued: sampleRow.record.dateIssued,
      issuedBy: sampleRow.record.issuedBy,
      extraFields: sampleRow.record.extraFields,
    });

    samplePreview = {
      certificateId: sampleRow.record.certificateId,
      participantName: sampleRow.record.participantName,
      email: sampleRow.record.email,
      eventName: sampleRow.record.eventName,
      certificateUrl: sampleRow.record.certificateUrl,
      verificationUrl,
      subject: rendered.subject,
      html: rendered.html,
    };
  }

  return {
    spreadsheetId,
    events: Array.from(byKey.values()),
    providers: listMailProviders(),
    templates: listCertificateMailTemplates(),
    participants,
    samplePreview,
  };
}

/**
 * Initialize empty mail_status cells (Column M) to '0' in a single batch update.
 */
export async function initializeMailStatus(options?: {
  eventKey?: string;
  spreadsheetId?: string;
}): Promise<InitializeMailStatusResult> {
  const spreadsheetId = options?.spreadsheetId || undefined;
  const rows = await getAllCertificateRows(spreadsheetId);
  const matching = rows.filter((r) => matchesEventFilter(r, options?.eventKey));
  const updates = matching
    .filter((r) => !(r.record.mailStatus || '').trim())
    .map((r) => ({ rowNumber: r.rowNumber, mailStatus: '0' }));

  if (updates.length > 0) {
    await batchUpdateCertificateMailStatus(updates, spreadsheetId);
  }

  return {
    initializedCount: updates.length,
    totalMatchingRows: matching.length,
  };
}

/**
 * Send up to 50 certificate emails for the selected event and provider.
 */
export async function sendCertificateMailBatch(
  options: SendBatchOptions
): Promise<SendBatchResult> {
  const eventKey = (options.eventKey || 'equiz-certificate').trim();
  const batchSize = Math.min(
    Math.max(Number(options.batchSize) || MAX_MAIL_BATCH_SIZE, 1),
    MAX_MAIL_BATCH_SIZE
  );
  const provider = getMailProvider(options.providerId);
  const spreadsheetId = options.spreadsheetId || undefined;

  const rows = await getAllCertificateRows(spreadsheetId);
  const eventRows = rows.filter((r) => matchesEventFilter(r, eventKey));

  // Test mode: send 1 rendered preview email to the specified testEmail without touching sheet state.
  if (options.testEmail) {
    const sample =
      eventRows.find(isSendableRow) || eventRows[0] || rows.find(isSendableRow);
    if (!sample) {
      throw new Error(`No certificate rows found for "${eventKey}" to generate a test email.`);
    }
    if (!isValidEmail(options.testEmail)) {
      throw new Error(`Invalid test email address: ${options.testEmail}`);
    }

    const verificationUrl = getVerificationUrl(sample.record.certificateId);
    const rendered = renderCertificateMail({
      certificateId: sample.record.certificateId,
      templateName: options.templateOverride || sample.record.templateName,
      participantName: sample.record.participantName,
      email: sample.record.email,
      eventName: sample.record.eventName || 'National Level E-Quiz',
      certificateUrl: sample.record.certificateUrl || verificationUrl,
      verificationUrl,
      dateIssued: sample.record.dateIssued,
      issuedBy: sample.record.issuedBy,
      extraFields: sample.record.extraFields,
    });

    const sendRes = await provider.sendOne({
      to: {
        email: options.testEmail.trim(),
        name: `${sample.record.participantName} (Test)`,
      },
      subject: `[TEST] ${rendered.subject}`,
      html: rendered.html,
      text: rendered.text,
      tags: ['certificate-test', eventKey],
    });

    return {
      provider: options.providerId,
      eventKey,
      dryRun: false,
      testMode: true,
      attempted: 1,
      sentCount: sendRes.success ? 1 : 0,
      failedCount: sendRes.success ? 0 : 1,
      revertedCount: 0,
      remainingPending: eventRows.filter(
        (r) => (r.record.mailStatus || '').trim() === '0' && isSendableRow(r)
      ).length,
      quotaExceeded: Boolean(sendRes.quotaExceeded),
      outcomes: [
        {
          rowNumber: sample.rowNumber,
          certificateId: sample.record.certificateId,
          participantName: sample.record.participantName,
          email: options.testEmail.trim(),
          eventName: sample.record.eventName,
          certificateUrl: sample.record.certificateUrl,
          status: sendRes.success ? 'sent' : 'failed',
          mailStatus: sendRes.success ? '1' : '-1',
          messageId: sendRes.messageId,
          error: sendRes.error,
        },
      ],
    };
  }

  const eligibleStatuses = options.includeFailed ? new Set(['0', '-1']) : new Set(['0']);
  const candidates = eventRows.filter((r) => {
    const ms = (r.record.mailStatus || '').trim();
    return eligibleStatuses.has(ms) && isSendableRow(r);
  });

  const batch = candidates.slice(0, batchSize);
  const remainingBeforeBatch = Math.max(candidates.length - batch.length, 0);

  if (batch.length === 0) {
    return {
      provider: options.providerId,
      eventKey,
      dryRun: Boolean(options.dryRun),
      testMode: false,
      attempted: 0,
      sentCount: 0,
      failedCount: 0,
      revertedCount: 0,
      remainingPending: 0,
      quotaExceeded: false,
      outcomes: [],
    };
  }

  if (options.dryRun) {
    return {
      provider: options.providerId,
      eventKey,
      dryRun: true,
      testMode: false,
      attempted: batch.length,
      sentCount: 0,
      failedCount: 0,
      revertedCount: 0,
      remainingPending: candidates.length,
      quotaExceeded: false,
      outcomes: batch.map((row) => ({
        rowNumber: row.rowNumber,
        certificateId: row.record.certificateId,
        participantName: row.record.participantName,
        email: row.record.email,
        eventName: row.record.eventName,
        certificateUrl: row.record.certificateUrl,
        status: 'skipped',
        mailStatus: '0',
      })),
    };
  }

  if (!provider.isConfigured()) {
    throw new Error(
      `Mail provider "${options.providerId}" is not configured. Check your environment variables.`
    );
  }

  // Lock rows as SENDING before sending so concurrent triggers cannot duplicate emails.
  await batchUpdateCertificateMailStatus(
    batch.map((r) => ({ rowNumber: r.rowNumber, mailStatus: 'SENDING' })),
    spreadsheetId
  );

  const messages: MailMessage[] = batch.map((row) => {
    const verificationUrl = getVerificationUrl(row.record.certificateId);
    const rendered = renderCertificateMail({
      certificateId: row.record.certificateId,
      templateName: options.templateOverride || row.record.templateName,
      participantName: row.record.participantName,
      email: row.record.email,
      eventName: row.record.eventName || 'National Level E-Quiz',
      certificateUrl: row.record.certificateUrl,
      verificationUrl,
      dateIssued: row.record.dateIssued,
      issuedBy: row.record.issuedBy,
      extraFields: row.record.extraFields,
    });

    return {
      to: {
        email: row.record.email.trim(),
        name: row.record.participantName.trim(),
      },
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      tags: ['certificate-mail', eventKey],
    };
  });

  let results;
  try {
    results = await provider.sendBatch(messages);
  } catch (err) {
    // Revert lock back to '0' if the provider call crashed before returning per-item results.
    await batchUpdateCertificateMailStatus(
      batch.map((r) => ({ rowNumber: r.rowNumber, mailStatus: '0' })),
      spreadsheetId
    );
    throw err;
  }

  const sheetUpdates: Array<{ rowNumber: number; mailStatus: string }> = [];
  const outcomes: BatchRecipientOutcome[] = [];
  let sentCount = 0;
  let failedCount = 0;
  let revertedCount = 0;
  let quotaExceeded = false;

  for (let i = 0; i < batch.length; i++) {
    const row = batch[i];
    const res = results[i];

    if (res?.success) {
      sentCount += 1;
      sheetUpdates.push({ rowNumber: row.rowNumber, mailStatus: '1' });
      outcomes.push({
        rowNumber: row.rowNumber,
        certificateId: row.record.certificateId,
        participantName: row.record.participantName,
        email: row.record.email,
        eventName: row.record.eventName,
        certificateUrl: row.record.certificateUrl,
        status: 'sent',
        mailStatus: '1',
        messageId: res.messageId,
      });
    } else if (res?.quotaExceeded) {
      // Quota hit: revert to '0' so it stays queued rather than failing permanently.
      quotaExceeded = true;
      revertedCount += 1;
      sheetUpdates.push({ rowNumber: row.rowNumber, mailStatus: '0' });
      outcomes.push({
        rowNumber: row.rowNumber,
        certificateId: row.record.certificateId,
        participantName: row.record.participantName,
        email: row.record.email,
        eventName: row.record.eventName,
        certificateUrl: row.record.certificateUrl,
        status: 'reverted',
        mailStatus: '0',
        error: res.error,
      });
    } else {
      failedCount += 1;
      sheetUpdates.push({ rowNumber: row.rowNumber, mailStatus: '-1' });
      outcomes.push({
        rowNumber: row.rowNumber,
        certificateId: row.record.certificateId,
        participantName: row.record.participantName,
        email: row.record.email,
        eventName: row.record.eventName,
        certificateUrl: row.record.certificateUrl,
        status: 'failed',
        mailStatus: '-1',
        error: res?.error || 'Unknown send error',
      });
    }
  }

  await batchUpdateCertificateMailStatus(sheetUpdates, spreadsheetId);

  return {
    provider: options.providerId,
    eventKey,
    dryRun: false,
    testMode: false,
    attempted: batch.length,
    sentCount,
    failedCount,
    revertedCount,
    remainingPending: remainingBeforeBatch + revertedCount,
    quotaExceeded,
    outcomes,
  };
}

export interface SendSingleOptions {
  providerId: MailProviderId;
  certificateId: string;
  templateOverride?: string;
  spreadsheetId?: string;
}

/**
 * Send a certificate email to a single participant whose mail_status is '0' or '-1'.
 */
export async function sendSingleCertificateMail(
  options: SendSingleOptions
): Promise<BatchRecipientOutcome> {
  const provider = getMailProvider(options.providerId);
  if (!provider.isConfigured()) {
    throw new Error(
      `Mail provider "${options.providerId}" is not configured. Check your environment variables.`
    );
  }

  const spreadsheetId = options.spreadsheetId || undefined;
  const rows = await getAllCertificateRows(spreadsheetId);
  const target = rows.find(
    (r) => r.record.certificateId.trim() === options.certificateId.trim()
  );

  if (!target) {
    throw new Error(`Certificate "${options.certificateId}" not found in sheet.`);
  }

  const currentMailStatus = (target.record.mailStatus || '').trim();
  if (currentMailStatus !== '0' && currentMailStatus !== '-1') {
    throw new Error(
      `Certificate "${options.certificateId}" has mail_status="${currentMailStatus || 'blank'}". Only rows with status 0 or -1 can be sent.`
    );
  }

  if (!isSendableRow(target)) {
    throw new Error(
      `Certificate "${options.certificateId}" is missing a valid email, Drive link, or ACTIVE status.`
    );
  }

  await batchUpdateCertificateMailStatus(
    [{ rowNumber: target.rowNumber, mailStatus: 'SENDING' }],
    spreadsheetId
  );

  const verificationUrl = getVerificationUrl(target.record.certificateId);
  const rendered = renderCertificateMail({
    certificateId: target.record.certificateId,
    templateName: options.templateOverride || target.record.templateName,
    participantName: target.record.participantName,
    email: target.record.email,
    eventName: target.record.eventName || 'National Level E-Quiz',
    certificateUrl: target.record.certificateUrl,
    verificationUrl,
    dateIssued: target.record.dateIssued,
    issuedBy: target.record.issuedBy,
    extraFields: target.record.extraFields,
  });

  let sendRes;
  try {
    sendRes = await provider.sendOne({
      to: {
        email: target.record.email.trim(),
        name: target.record.participantName.trim(),
      },
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      tags: ['certificate-mail-single', target.record.templateName || 'certificate'],
    });
  } catch (err) {
    await batchUpdateCertificateMailStatus(
      [{ rowNumber: target.rowNumber, mailStatus: currentMailStatus }],
      spreadsheetId
    );
    throw err;
  }

  const nextStatus: '0' | '1' | '-1' = sendRes.success
    ? '1'
    : sendRes.quotaExceeded
      ? '0'
      : '-1';

  await batchUpdateCertificateMailStatus(
    [{ rowNumber: target.rowNumber, mailStatus: nextStatus }],
    spreadsheetId
  );

  return {
    rowNumber: target.rowNumber,
    certificateId: target.record.certificateId,
    participantName: target.record.participantName,
    email: target.record.email,
    eventName: target.record.eventName,
    certificateUrl: target.record.certificateUrl,
    status: sendRes.success ? 'sent' : sendRes.quotaExceeded ? 'reverted' : 'failed',
    mailStatus: nextStatus,
    messageId: sendRes.messageId,
    error: sendRes.error,
  };
}
