import { NextResponse } from 'next/server';
import { GATE_COORD_COOKIE } from '@/lib/gate-series';

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.delete(GATE_COORD_COOKIE);
  return response;
}
