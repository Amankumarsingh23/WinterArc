import type { Row, WinterDB } from './database'

type Journey = NonNullable<Row<'books'>['journeys']>[number]
type Milestone = {
  bookId: string
  title: string
  journey: Journey
  date: string
  finished: boolean
}

// Journeys are embedded in their canonical book. A reread can begin and
// finish without a session or any change to the original completion date.
export async function journeyEvents(
  db: WinterDB,
  range: { from: string; to: string; arcId?: string },
) {
  const events: Milestone[] = []
  const inside = (day: string) => day >= range.from && day <= range.to
  await db.rows('books').each(({ id: bookId, title, journeys }) => {
    for (const journey of journeys ?? []) {
      if (range.arcId && range.arcId !== journey.arcId) continue
      if (inside(journey.start))
        events.push({
          bookId,
          title,
          journey,
          date: journey.start,
          finished: false,
        })
      if (
        journey.status === 'Finished' &&
        journey.completed &&
        inside(journey.completed)
      )
        events.push({
          bookId,
          title,
          journey,
          date: journey.completed,
          finished: true,
        })
    }
  })
  return events
}
