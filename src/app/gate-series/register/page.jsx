import { redirect } from 'next/navigation';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import GateSeriesRegisterClient from './GateSeriesRegisterClient';

export const metadata = {
  title: 'GATE Series Registration | Ramanujan Maths Club, CBIT',
  description:
    'Register with Google for the RMC GATE Series—curated Engineering Mathematics, Aptitude, and GATE paper practice.',
};

export const dynamic = 'force-dynamic';

export default async function GateSeriesRegisterPage() {
  let initialUser = null;
  let initialRegistration = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user?.email) {
      const email = user.email.trim().toLowerCase();
      initialUser = {
        email,
        fullName: String(user.user_metadata?.full_name || '').trim(),
        avatarUrl: String(user.user_metadata?.avatar_url || '').trim(),
      };

      const admin = createAdminClient();
      const { data: reg } = await admin
        .from('gate_series_registrations')
        .select('id, email, name, roll_no, college, preferred_paper, created_at')
        .eq('email', email)
        .maybeSingle();

      if (reg) {
        initialRegistration = reg;
      }
    }
  } catch (err) {
    console.error('[GATE Series Page] Initial load error:', err);
  }

  if (initialRegistration) {
    redirect('/gate-series');
  }

  return (
    <GateSeriesRegisterClient
      initialUser={initialUser}
      initialRegistration={initialRegistration}
    />
  );
}
