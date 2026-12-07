import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/app/admin/actions';
import { sendCertificateMailBatch, type MailProviderId } from '@/lib/mail';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    if (
      process.env.NODE_ENV !== 'development' &&
      !(await isAdminAuthenticated())
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const providerId = (body.provider || 'brevo') as MailProviderId;
    if (providerId !== 'brevo' && providerId !== 'resend') {
      return NextResponse.json(
        { error: `Invalid mail provider "${providerId}". Use "brevo" or "resend".` },
        { status: 400 }
      );
    }

    const result = await sendCertificateMailBatch({
      providerId,
      eventKey: body.eventKey || 'equiz-certificate',
      templateOverride: body.templateOverride || undefined,
      batchSize: body.batchSize ?? 50,
      includeFailed: Boolean(body.includeFailed),
      dryRun: Boolean(body.dryRun),
      testEmail: body.testEmail ? String(body.testEmail).trim() : undefined,
      spreadsheetId: body.spreadsheetId || undefined,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Certificate Mail Send Batch] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
