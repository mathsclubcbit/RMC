import { NextRequest, NextResponse } from 'next/server';
import {
  setGateCoordinatorCookie,
  signGateCoordinatorToken,
} from '@/lib/gate-series';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const password = String(body.password || '').trim();

    const expected = (
      process.env.GATE_COORDINATOR_PASSWORD ||
      process.env.ADMIN_PASSWORD ||
      ''
    ).trim();

    if (!expected) {
      return NextResponse.json(
        { error: 'GATE_COORDINATOR_PASSWORD is not configured on the server.' },
        { status: 500 }
      );
    }

    if (!password || password !== expected) {
      return NextResponse.json(
        { error: 'Invalid coordinator password.' },
        { status: 401 }
      );
    }

    const token = await signGateCoordinatorToken();
    const response = NextResponse.json({ success: true });
    setGateCoordinatorCookie(response, token);
    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
