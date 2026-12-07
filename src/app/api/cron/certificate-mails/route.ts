import { NextResponse } from 'next/server';
import { sendCertificateMailBatch, type MailProviderId } from '@/lib/mail';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (
    process.env.NODE_ENV === 'production' &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const rawProvider = (
      process.env.DEFAULT_CERTIFICATE_MAIL_PROVIDER || 'brevo'
    ).toLowerCase();
    const providerId: MailProviderId =
      rawProvider === 'resend' ? 'resend' : 'brevo';

    const eventKey =
      process.env.DEFAULT_CERTIFICATE_MAIL_EVENT || 'equiz-certificate';
    const batchSize = Number(process.env.CERTIFICATE_MAIL_BATCH_SIZE || '50');

    const result = await sendCertificateMailBatch({
      providerId,
      eventKey,
      batchSize,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Cron Certificate Mails] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
