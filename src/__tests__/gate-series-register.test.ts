import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockSingle = vi.fn();
const mockUpsert = vi.fn(() => ({
  select: () => ({
    single: mockSingle,
  }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: mockMaybeSingle,
        }),
      }),
      upsert: mockUpsert,
    }),
  }),
}));

import { GET, POST } from '@/app/api/gate-series/register/route';

describe('GATE Series Registration API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('GET returns unauthenticated when no Google user session exists', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    const res = await GET();
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toEqual({
      authenticated: false,
      user: null,
      registration: null,
    });
  });

  it('POST rejects unauthenticated requests with 401', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    const req = new NextRequest('http://localhost:3000/api/gate-series/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Asha Rao',
        rollNo: '160123733001',
        college: 'CBIT',
        preferredPaper: 'CS — Computer Science & Information Technology',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('POST validates required fields with 400', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'uid-1', email: 'asha@example.com' } },
      error: null,
    });
    const req = new NextRequest('http://localhost:3000/api/gate-series/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Asha Rao',
        rollNo: '12',
        college: 'CBIT',
        preferredPaper: '',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('POST upserts registration for authenticated Google user', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'uid-1', email: 'Asha@Example.com' } },
      error: null,
    });
    const savedRow = {
      id: 'reg-1',
      email: 'asha@example.com',
      name: 'Asha Rao',
      roll_no: '160123733001',
      college: 'CBIT',
      preferred_paper: 'MA — Mathematics',
      created_at: '2026-12-15T00:00:00Z',
    };
    mockSingle.mockResolvedValue({ data: savedRow, error: null });

    const req = new NextRequest('http://localhost:3000/api/gate-series/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Asha Rao',
        rollNo: '160123733001',
        college: 'CBIT',
        preferredPaper: 'MA — Mathematics',
      }),
    });

    const res = await POST(req);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.registration).toEqual(savedRow);
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'uid-1',
        email: 'asha@example.com',
        name: 'Asha Rao',
        roll_no: '160123733001',
        college: 'CBIT',
        preferred_paper: 'MA — Mathematics',
      }),
      { onConflict: 'email', ignoreDuplicates: false }
    );
  });
});
