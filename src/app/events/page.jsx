import { getCachedEvents } from "@/lib/supabase/server";
import EventsClient from "./EventsClient";

export const revalidate = 3600; // ISR: Revalidate every hour

const GATE_SERIES_EVENT = {
    id: "gate-series",
    title: "GATE Series",
    eventType: "GATE Series",
    category: "gate series",
    status: "LIVE",
    date: "16 Dec - 3 Feb",
    location: "Online • RMC CBIT",
    description: "50 days of daily GATE preparation — 10 Daily Questions & 3 Mock Tests.",
    img: "/assets/events/gate-series-banner.jpg",
    posterDesktop: "/assets/events/gate-series-banner.jpg",
    posterMobile: "/assets/events/gate-series-banner.jpg",
    href: "/gate-series/register",
    ctaLabel: "Register",
};

export default async function EventsPage() {
    // Fetch cached events on the server
    const dbEvents = await getCachedEvents();
    const hasGateSeries = (dbEvents || []).some(
        (e) => e.id === "gate-series" || e.title?.toLowerCase() === "gate series"
    );
    const events = hasGateSeries ? dbEvents : [GATE_SERIES_EVENT, ...(dbEvents || [])];

    return <EventsClient initialEvents={events} />;
}
