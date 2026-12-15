import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RegistrationPayload {
  name?: string;
  rollNo?: string;
  college?: string;
  preferredPaper?: string;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        registration: null,
      });
    }

    const email = user.email.trim().toLowerCase();
    const admin = createAdminClient();
    const { data: registration, error: dbError } = await admin
      .from('gate_series_registrations')
      .select('id, email, name, roll_no, college, preferred_paper, created_at')
      .eq('email', email)
      .maybeSingle();

    if (dbError) {
      console.error('[GATE Series GET] DB error:', dbError.message);
      return NextResponse.json(
        { error: 'Failed to load registration status.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        email,
        fullName: String(user.user_metadata?.full_name || '').trim(),
        avatarUrl: String(user.user_metadata?.avatar_url || '').trim(),
      },
      registration,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[GATE Series GET] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in with Google first.' },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as RegistrationPayload;
    const name = String(body.name || '').trim();
    const rollNo = String(body.rollNo || '').trim().toUpperCase();
    const college = String(body.college || '').trim();
    const preferredPaper = String(body.preferredPaper || '').trim();

    if (name.length < 2) {
      return NextResponse.json(
        { error: 'Please enter your full name (at least 2 characters).' },
        { status: 400 }
      );
    }
    if (rollNo.length < 3) {
      return NextResponse.json(
        { error: 'Please enter a valid roll number (at least 3 characters).' },
        { status: 400 }
      );
    }
    if (college.length < 2) {
      return NextResponse.json(
        { error: 'Please enter your college or institute name.' },
        { status: 400 }
      );
    }
    if (!preferredPaper) {
      return NextResponse.json(
        { error: 'Please select your preferred GATE paper.' },
        { status: 400 }
      );
    }

    const email = user.email.trim().toLowerCase();
    const admin = createAdminClient();

    const { data: registration, error: dbError } = await admin
      .from('gate_series_registrations')
      .upsert(
        {
          user_id: user.id,
          email,
          name,
          roll_no: rollNo,
          college,
          preferred_paper: preferredPaper,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: 'email',
          ignoreDuplicates: false,
        }
      )
      .select('id, email, name, roll_no, college, preferred_paper, created_at')
      .single();

    if (dbError) {
      console.error('[GATE Series POST] DB error:', dbError.message);
      return NextResponse.json(
        { error: 'Could not save registration. Please try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      registration,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('[GATE Series POST] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
