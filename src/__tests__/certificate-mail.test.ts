import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderCertificateMail } from '@/lib/mail/templates';
import { BrevoMailProvider } from '@/lib/mail/providers/brevo';
import { parseSenderAddress } from '@/lib/mail/providers/types';

import type { MailMessage } from '@/lib/mail/providers';

// Mock certificate sheet helpers & mail providers for orchestrator unit tests
const mockGetAllCertificateRows = vi.fn();
const mockBatchUpdateMailStatus = vi.fn();
const mockGetVerificationUrl = vi.fn((id: string) => `https://rmccbit.in/verify/${id}`);

vi.mock('@/lib/certificates', () => ({
  getAllCertificateRows: (...args: unknown[]) => mockGetAllCertificateRows(...args),
  batchUpdateCertificateMailStatus: (...args: unknown[]) => mockBatchUpdateMailStatus(...args),
  getVerificationUrl: (id: string) => mockGetVerificationUrl(id),
}));

const mockSendBatch = vi.fn();
const mockSendOne = vi.fn();
const mockIsConfigured = vi.fn(() => true);

vi.mock('@/lib/mail/providers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/mail/providers')>();
  return {
    ...actual,
    getMailProvider: () => ({
      id: 'brevo',
      isConfigured: () => mockIsConfigured(),
      getInfo: () => ({
        id: 'brevo',
        name: 'Brevo (Transactional REST API)',
        configured: mockIsConfigured(),
        dailyLimit: 300,
        maxBatchSize: 50,
        note: 'Test',
        senderEmail: 'noreply@rmccbit.in',
      }),
      sendOne: (...args: unknown[]) => mockSendOne(...args),
      sendBatch: (...args: unknown[]) => mockSendBatch(...args),
    }),
  };
});

import {
  getCertificateMailOverview,
  initializeMailStatus,
  sendCertificateMailBatch,
  sendSingleCertificateMail,
} from '@/lib/mail/certificate-mailer';

describe('Certificate Mail System', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsConfigured.mockReturnValue(true);
    mockBatchUpdateMailStatus.mockResolvedValue(undefined);
  });

  it('parses sender address strings cleanly', () => {
    expect(parseSenderAddress('RMC CBIT <noreply@rmccbit.in>')).toEqual({
      name: 'RMC CBIT',
      email: 'noreply@rmccbit.in',
    });
    expect(parseSenderAddress('noreply@rmccbit.in')).toEqual({
      name: 'Ramanujan Maths Club',
      email: 'noreply@rmccbit.in',
    });
  });

  it('renders equiz mail with participant name, event name, Drive link, and escapes HTML', () => {
    const rendered = renderCertificateMail({
      certificateId: 'CERT-20261207-ABCD',
      templateName: 'equiz-certificate',
      participantName: 'Asha <Rao>',
      email: 'asha@example.com',
      eventName: 'National Level E-Quiz',
      certificateUrl: 'https://drive.google.com/file/d/123/view',
      verificationUrl: 'https://rmccbit.in/verify/CERT-20261207-ABCD',
    });

    expect(rendered.subject).toContain('National Level E-Quiz');
    expect(rendered.html).toContain('Asha &lt;Rao&gt;');
    expect(rendered.html).toContain('https://drive.google.com/file/d/123/view');
    expect(rendered.html).toContain('https://rmccbit.in/verify/CERT-20261207-ABCD');
    expect(rendered.html).not.toContain('<Rao>');
    expect(rendered.text).toContain('Participant Name: Asha <Rao>');
    expect(rendered.text).toContain('Event Name: National Level E-Quiz');
  });

  it('falls back to generic template for future events', () => {
    const rendered = renderCertificateMail({
      certificateId: 'CERT-20261207-NEW1',
      templateName: 'future-workshop-2027',
      participantName: 'Kiran Kumar',
      email: 'kiran@example.com',
      eventName: 'Calculus Bootcamp',
      certificateUrl: 'https://drive.google.com/file/d/999/view',
      verificationUrl: 'https://rmccbit.in/verify/CERT-20261207-NEW1',
    });

    expect(rendered.subject).toContain('Calculus Bootcamp');
    expect(rendered.html).toContain('Kiran Kumar');
    expect(rendered.html).toContain('https://drive.google.com/file/d/999/view');
  });

  it('initializes blank mail_status cells to 0', async () => {
    mockGetAllCertificateRows.mockResolvedValue([
      {
        rowNumber: 2,
        record: {
          certificateId: 'CERT-1',
          templateName: 'equiz-certificate',
          participantName: 'One',
          email: 'one@example.com',
          eventName: 'National Level E-Quiz',
          dateIssued: '2026-12-07',
          status: 'ACTIVE',
          extraFields: {},
          certificateUrl: 'https://drive.google.com/1',
          issuedBy: 'RMC',
          verifiedCount: 0,
          lastVerifiedAt: '',
          mailStatus: '',
        },
      },
      {
        rowNumber: 3,
        record: {
          certificateId: 'CERT-2',
          templateName: 'equiz-certificate',
          participantName: 'Two',
          email: 'two@example.com',
          eventName: 'National Level E-Quiz',
          dateIssued: '2026-12-07',
          status: 'ACTIVE',
          extraFields: {},
          certificateUrl: 'https://drive.google.com/2',
          issuedBy: 'RMC',
          verifiedCount: 0,
          lastVerifiedAt: '',
          mailStatus: '1',
        },
      },
    ]);

    const res = await initializeMailStatus({ eventKey: 'equiz-certificate' });
    expect(res).toEqual({ initializedCount: 1, totalMatchingRows: 2 });
    expect(mockBatchUpdateMailStatus).toHaveBeenCalledWith(
      [{ rowNumber: 2, mailStatus: '0' }],
      undefined
    );
  });

  it('caps batch at 50 and updates mail_status to 1 (sent), -1 (failed), and 0 (quota reverted)', async () => {
    const rows = Array.from({ length: 60 }, (_, idx) => ({
      rowNumber: idx + 2,
      record: {
        certificateId: `CERT-${idx + 1}`,
        templateName: 'equiz-certificate',
        participantName: `User ${idx + 1}`,
        email: `user${idx + 1}@example.com`,
        eventName: 'National Level E-Quiz',
        dateIssued: '2026-12-07',
        status: 'ACTIVE' as const,
        extraFields: {},
        certificateUrl: `https://drive.google.com/${idx + 1}`,
        issuedBy: 'RMC',
        verifiedCount: 0,
        lastVerifiedAt: '',
        mailStatus: '0',
      },
    }));

    mockGetAllCertificateRows.mockResolvedValue(rows);
    mockSendBatch.mockImplementation(async (msgs: MailMessage[]) =>
      msgs.map((m, idx) => {
        if (idx === 1) {
          return { email: m.to.email, success: false, error: 'Invalid address' };
        }
        if (idx === 49) {
          return {
            email: m.to.email,
            success: false,
            error: 'Daily quota exceeded',
            quotaExceeded: true,
          };
        }
        return { email: m.to.email, success: true, messageId: `msg-${idx}` };
      })
    );

    const res = await sendCertificateMailBatch({
      providerId: 'brevo',
      eventKey: 'equiz-certificate',
      batchSize: 50,
    });

    expect(res.attempted).toBe(50);
    expect(res.sentCount).toBe(48);
    expect(res.failedCount).toBe(1);
    expect(res.revertedCount).toBe(1);
    expect(res.quotaExceeded).toBe(true);
    expect(res.remainingPending).toBe(11); // 10 not in batch + 1 reverted

    // First call locks 50 rows as SENDING
    expect(mockBatchUpdateMailStatus).toHaveBeenNthCalledWith(
      1,
      expect.arrayContaining([{ rowNumber: 2, mailStatus: 'SENDING' }]),
      undefined
    );
    // Second call writes final statuses: 1, -1, 0
    const finalUpdates = mockBatchUpdateMailStatus.mock.calls[1][0];
    expect(finalUpdates).toHaveLength(50);
    expect(finalUpdates[0]).toEqual({ rowNumber: 2, mailStatus: '1' });
    expect(finalUpdates[1]).toEqual({ rowNumber: 3, mailStatus: '-1' });
    expect(finalUpdates[49]).toEqual({ rowNumber: 51, mailStatus: '0' });
  });

  it('Brevo provider returns clear error when BREVO_API_KEY is missing', async () => {
    const prev = process.env.BREVO_API_KEY;
    delete process.env.BREVO_API_KEY;
    const brevo = new BrevoMailProvider();
    expect(brevo.isConfigured()).toBe(false);
    const res = await brevo.sendBatch([
      {
        to: { email: 'a@example.com', name: 'A' },
        subject: 'Subj',
        html: '<p>Hi</p>',
        text: 'Hi',
      },
    ]);
    expect(res[0].success).toBe(false);
    expect(res[0].error).toContain('BREVO_API_KEY');
    if (prev !== undefined) process.env.BREVO_API_KEY = prev;
  });

  it('returns participants in overview and sends a single 0 or -1 row', async () => {
    mockGetAllCertificateRows.mockResolvedValue([
      {
        rowNumber: 2,
        record: {
          certificateId: 'CERT-SINGLE-01',
          templateName: 'equiz-certificate',
          participantName: 'Test Participant',
          email: 'test@example.com',
          eventName: 'National Level E-Quiz',
          dateIssued: '2026-12-07',
          status: 'ACTIVE',
          extraFields: {},
          certificateUrl: 'https://drive.google.com/file/d/abc/view',
          issuedBy: 'RMC',
          verifiedCount: 0,
          lastVerifiedAt: '',
          mailStatus: '-1',
        },
      },
      {
        rowNumber: 3,
        record: {
          certificateId: 'CERT-SENT-02',
          templateName: 'equiz-certificate',
          participantName: 'Already Sent',
          email: 'sent@example.com',
          eventName: 'National Level E-Quiz',
          dateIssued: '2026-12-07',
          status: 'ACTIVE',
          extraFields: {},
          certificateUrl: 'https://drive.google.com/file/d/def/view',
          issuedBy: 'RMC',
          verifiedCount: 0,
          lastVerifiedAt: '',
          mailStatus: '1',
        },
      },
    ]);

    const overview = await getCertificateMailOverview({ eventKey: 'equiz-certificate' });
    expect(overview.participants).toHaveLength(2);
    expect(overview.participants[0].sendable).toBe(true);
    expect(overview.participants[0].mailStatus).toBe('-1');

    mockSendOne.mockResolvedValue({
      email: 'test@example.com',
      success: true,
      messageId: 'single-msg-1',
    });

    const outcome = await sendSingleCertificateMail({
      providerId: 'brevo',
      certificateId: 'CERT-SINGLE-01',
    });

    expect(outcome.status).toBe('sent');
    expect(outcome.mailStatus).toBe('1');
    expect(mockBatchUpdateMailStatus).toHaveBeenNthCalledWith(
      1,
      [{ rowNumber: 2, mailStatus: 'SENDING' }],
      undefined
    );
    expect(mockBatchUpdateMailStatus).toHaveBeenNthCalledWith(
      2,
      [{ rowNumber: 2, mailStatus: '1' }],
      undefined
    );

    await expect(
      sendSingleCertificateMail({
        providerId: 'brevo',
        certificateId: 'CERT-SENT-02',
      })
    ).rejects.toThrow('Only rows with status 0 or -1 can be sent');
  });
});
