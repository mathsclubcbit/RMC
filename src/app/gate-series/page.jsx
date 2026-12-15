import GateSeriesHubClient from './GateSeriesHubClient';

export const metadata = {
  title: 'GATE Series | Ramanujan Maths Club, CBIT',
  description:
    'Daily 10 GATE practice questions (5 General + 5 Paper-Specific), 3 Mock Tests, Streak Scorecard, and Leaderboard.',
};

export const dynamic = 'force-dynamic';

export default function GateSeriesPage() {
  return <GateSeriesHubClient />;
}
