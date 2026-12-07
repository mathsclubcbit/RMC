import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/app/admin/actions';
import { initializeMailStatus } from '@/lib/mail';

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
    const result = await initializeMailStatus({
      eventKey: body.eventKey || 'equiz-certificate',
      spreadsheetId: body.spreadsheetId || undefined,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[Certificate Mail Initialize] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
