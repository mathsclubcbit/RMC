export const GATE_SERIES_EVENT_CARD = {
  id: 'gate-series',
  title: 'GATE Series',
  eventType: 'GATE Series',
  category: 'gate series',
  status: 'LIVE',
  date: '16 Dec - 3 Feb',
  location: 'Online • RMC CBIT',
  description: '50 days of daily GATE preparation — 10 Daily Questions & 3 Mock Tests.',
  img: '/assets/events/gate-series-banner.jpg',
  posterDesktop: '/assets/events/gate-series-banner.jpg',
  posterMobile: '/assets/events/gate-series-banner.jpg',
  href: '/gate-series/register',
  ctaLabel: 'Register',
};

export function withGateSeriesEvent<T extends { id?: string; title?: string }>(
  events: T[] = []
): (T | typeof GATE_SERIES_EVENT_CARD)[] {
  const hasGateSeries = events.some(
    (e) => e.id === 'gate-series' || e.title?.toLowerCase() === 'gate series'
  );
  return hasGateSeries ? events : [GATE_SERIES_EVENT_CARD, ...events];
}
