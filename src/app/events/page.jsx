import { getCachedEvents } from "@/lib/supabase/server";
import { withGateSeriesEvent } from "@/lib/gate-series/event-card";
import EventsClient from "./EventsClient";

export const revalidate = 3600; // ISR: Revalidate every hour

export default async function EventsPage() {
    // Fetch cached events on the server
    const dbEvents = await getCachedEvents();
    const events = withGateSeriesEvent(dbEvents || []);

    return <EventsClient initialEvents={events} />;
}
