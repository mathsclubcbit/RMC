import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/app/admin/actions';
import { getCertificateMailOverview } from '@/lib/mail';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    if (
      process.env.NODE_ENV !== 'development' &&
      !(await isAdminAuthenticated())
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const eventKey = searchParams.get('eventKey') || 'equiz-certificate';
    const templateOverride = searchParams.get('templateOverride') || undefined;
    const spreadsheetId = searchParams.get('spreadsheetId') || undefined;

    const overview = await getCertificateMailOverview({
      eventKey,
      templateOverride,
      spreadsheetId,
    });

    return NextResponse.json(overview);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Certificate Mail Status] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
