import { Link } from 'react-router-dom'

const civil = /^[1-9]\d{3}-\d{2}-\d{2}$/

/**
 * Opens the Universal Day Machine on a record's date. Rendered only for a full civil date, so an
 * approximate (month- or year-only) date is never sent to an invented day.
 */
export function DayLink({ date, label = 'See everything from this day' }: { date?: string; label?: string }) {
  if (!date || !civil.test(date)) return null
  return (
    <Link className="atlas-day-link" to={'/atlas/calendar/day?date=' + date}>
      {label}
    </Link>
  )
}
