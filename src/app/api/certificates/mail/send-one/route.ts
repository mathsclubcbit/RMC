import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/app/admin/actions';
import { sendSingleCertificateMail, type MailProviderId } from '@/lib/mail';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

    const certificateId = String(body.certificateId || '').trim();
    if (!certificateId) {
      return NextResponse.json(
        { error: 'certificateId is required.' },
        { status: 400 }
      );
    }

    const outcome = await sendSingleCertificateMail({
      providerId,
      certificateId,
      templateOverride: body.templateOverride || undefined,
      spreadsheetId: body.spreadsheetId || undefined,
    });

    return NextResponse.json({
      success: outcome.status === 'sent',
      outcome,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Certificate Mail Send One] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
