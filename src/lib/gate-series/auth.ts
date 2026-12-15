import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { SignJWT, jwtVerify } from 'jose';
import { getSecret } from '@/lib/jwt';
import { isAdminAuthenticated } from '@/app/admin/actions';

export const GATE_COORD_COOKIE = 'gate_coordinator_token';

export async function signGateCoordinatorToken(): Promise<string> {
  return new SignJWT({ type: 'gate_coordinator', role: 'coordinator' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(getSecret());
}

export async function verifyGateCoordinatorToken(token?: string): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload?.type === 'gate_coordinator';
  } catch {
    return false;
  }
}

export async function isGateCoordinatorAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const coordToken = cookieStore.get(GATE_COORD_COOKIE)?.value;
  if (await verifyGateCoordinatorToken(coordToken)) {
    return true;
  }
  return isAdminAuthenticated();
}

export async function requireGateCoordinator(request: NextRequest): Promise<boolean> {
  const coordToken = request.cookies.get(GATE_COORD_COOKIE)?.value;
  if (await verifyGateCoordinatorToken(coordToken)) {
    return true;
  }
  return isAdminAuthenticated();
}

export function setGateCoordinatorCookie(response: NextResponse, token: string): void {
  response.cookies.set(GATE_COORD_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  });
}
