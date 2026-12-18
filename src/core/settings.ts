import { schemas, type Row, type WinterDB } from './database'
import { stampRow } from './identity'

export function preferences(): Row<'settings'> {
  return {
    ...stampRow('preferences'),
    id: 'preferences',
    name: '',
    zone: 'Asia/Kolkata',
    theme: 'Dark',
    animation: true,
  }
}

/**
 * Changes preferences from what is stored now, never from what a screen read earlier: several worlds keep
 * choices in this one record, and a stale copy would undo theirs. When none are stored yet, starts from
 * `otherwise`, or changes nothing and returns nothing.
 */
export function updatePreferences(
  db: WinterDB,
  change: (stored: Row<'settings'>) => Partial<Row<'settings'>>,
  otherwise?: Row<'settings'>,
) {
  const settings = db.rows('settings')
  return db.transaction('rw', settings, async () => {
    const stored = (await settings.get('preferences')) ?? otherwise
    if (!stored) return undefined
    const next = schemas.settings.parse({
      ...stored,
      ...change(stored),
      ...stampRow('preferences', stored.created),
    })
    await settings.put(next)
    return next
  })
}
