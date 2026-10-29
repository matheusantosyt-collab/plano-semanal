import type { CalEvent } from '../../../core/ics'

/** A calendar entry: read-only, so it is neither draggable nor completable. */
export function EventChip({ event }: { event: CalEvent }) {
  return (
    <div className="event" data-testid="event" title={event.time ? `${event.time} ${event.title}` : event.title}>
      {event.time && <b>{event.time}</b>}
      <span>{event.title}</span>
    </div>
  )
}
