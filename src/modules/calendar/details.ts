import type { WinterDB } from '../../core/database'
import { format } from '../../core/money'

/**
 * Sensitive local detail, read only after the owner explicitly asks for it on the current screen.
 * Nothing here is cached, persisted, placed in a URL, exported or passed to any other view.
 * Private notes are never included: the linked record remains the place to read them.
 */
export type Detail = { label: string; value: string; href: string }

const hours = (ms: number) => {
  const minutes = Math.round(ms / 60000)
  return Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min'
}

export async function healthDetails(db: WinterDB, day: string): Promise<Detail[]> {
  const hidden = new Set(
    (await db.rows('settings').get('preferences'))?.vitalityHidden ?? [],
  )
  const [entries, weights] = await Promise.all([
    db.rows('vitalityEntries').where('date').equals(day).toArray(),
    hidden.has('weight') ? [] : db.rows('weight').where('date').equals(day).toArray(),
  ])
  const out: Detail[] = weights.map((row) => ({
    label: 'Weight',
    value: row.kg + ' kg' + (row.time ? ' at ' + row.time : ''),
    href: '/atlas/vitality/body',
  }))
  let water = 0
  for (const row of entries) {
    if (hidden.has(row.kind)) continue
    switch (row.kind) {
      case 'sleep':
        out.push({
          label: row.nap ? 'Nap' : 'Sleep',
          value:
            hours(Date.parse(row.end) - Date.parse(row.start)) +
            (row.quality ? ' · quality ' + row.quality + '/5' : ''),
          href: '/atlas/vitality/sleep',
        })
        break
      case 'meal':
        out.push({
          label: 'Meal · ' + row.category,
          value: [
            row.title,
            row.calories !== undefined && row.calories + ' kcal',
            row.protein !== undefined && row.protein + ' g protein',
          ]
            .filter(Boolean)
            .join(' · '),
          href: '/atlas/vitality/kitchen',
        })
        break
      case 'water':
        water += row.ml
        break
      case 'checkin':
        out.push({
          label: 'Wellbeing check-in',
          value:
            (
              [
                ['energy', row.energy],
                ['mood', row.mood],
                ['stress', row.stress],
                ['recovery', row.recovery],
              ] as const
            )
              .filter(([, value]) => value !== undefined)
              .map(([name, value]) => name + ' ' + value + '/5')
              .join(' · ') || 'Recorded',
          href: '/atlas/vitality/journal',
        })
        break
      case 'body':
        out.push({
          label: row.measurement,
          value: row.centimetres + ' cm',
          href: '/atlas/vitality/measurements',
        })
        break
    }
  }
  if (water)
    out.push({ label: 'Hydration', value: water + ' ml', href: '/atlas/vitality/water' })
  return out
}

/** Financial activity for one day, calculated by MoneyOS itself from posted transactions. */
export async function moneyDetails(db: WinterDB, day: string): Promise<Detail[]> {
  const { summarizeDays } = await import('../money/analysis')
  const href = '/atlas/money/ledger?from=' + day + '&to=' + day
  return [...(await summarizeDays(db, day, day))].flatMap(([currency, s]) => [
    ...(s.income ? [{ label: 'Income · ' + currency, value: format(s.income, currency), href }] : []),
    ...(s.expenses ? [{ label: 'Spending · ' + currency, value: format(s.expenses, currency), href }] : []),
    ...(s.contributions
      ? [{ label: 'Investment additions · ' + currency, value: format(s.contributions, currency), href }]
      : []),
  ])
}
