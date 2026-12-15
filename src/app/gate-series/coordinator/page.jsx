import { redirect } from 'next/navigation';
import { isGateCoordinatorAuthenticated } from '@/lib/gate-series';
import GateCoordinatorClient from './GateCoordinatorClient';

export const metadata = {
  title: 'GATE Series Coordinator Dashboard | RMC CBIT',
};

export const dynamic = 'force-dynamic';

export default async function GateCoordinatorPage() {
  const authed = await isGateCoordinatorAuthenticated();
  if (!authed) {
    redirect('/gate-series/coordinator/login');
  }

  return <GateCoordinatorClient />;
}
