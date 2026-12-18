import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { project } from '../calendar/projection'
import { collect } from '../press/reporting'
import { blank, save, stamp } from './repository'
import type { Edition } from '../press/reporting'
import { publishableSources } from '../press/repository'

it('preserves the original dream and limits selection even under concurrent writes', async () => {
  const db = new WinterDB()
  try {
    const rows = Array.from({ length: 31 }, (_, i) => ({
      ...blank(),
      title: 'Trip ' + i,
      selected: true,
    }))
    const result = await Promise.allSettled(rows.map((row) => save(db, row)))
    expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(30)
    await save(db, { ...rows[30], selected: false })
    const prior = (await db.rows('dreams').get(rows[0].id))!
    await save(db, { ...prior, title: 'A quieter weekend', status: 'Outgrown' })
    const changed = await db.rows('dreams').get(prior.id)
    expect(changed?.history[0].title).toBe('Trip 0')
    expect(await db.rows('dreams').count()).toBe(31)
  } finally {
    await db.delete()
  }
})
it('restores references and only projects anonymous non-family fulfilments', async () => {
  const db = new WinterDB(),
    copy = new WinterDB(true)
  try {
    const range = { from: '2026-01-01', to: '2026-01-31' },
      zone = 'UTC'
    const row = {
      ...blank(),
      title: 'Private title',
      why: 'Private writing',
      status: 'Fulfilled' as const,
      completed: range.from,
      refs: [{ table: 'books' as const, id: 'retired' }],
    }
    await save(db, row)
    await save(db, { ...row, id: 'family', loved: true })
    const events = await project({ db, range, zone, worlds: ['Before 30'] })
    expect(events).toHaveLength(1)
    expect(
      await project({
        db,
        range,
        zone,
        worlds: ['Before 30'],
        resurfacing: true,
      }),
    ).toEqual([])
    const report = (await collect(db, range, zone)).find(
      (r) => r.id === 'dreams',
    )
    expect(report?.metrics[0].value).toBe(1)
    const { sources, ...counted } = report!
    expect(JSON.stringify([events, counted])).not.toContain('Private')
    // The Editorial Studio may offer titles. Each is marked private, and none can be printed or shared until it is ticked.
    expect(sources.length).toBeGreaterThan(0)
    expect(sources.every((s) => s.sensitive)).toBe(true)
    for (const share of [true, false]) expect(publishableSources({ selections: [], format: 'Collector' } as unknown as Edition, report!, share)).toEqual([])
    const backup = await readBackup(await makeBackup(db, row.created))
    await restore(copy, backup, 'replace')
    const saved = (await copy.rows('dreams').get(row.id))!
    expect(saved.refs).toEqual(row.refs)
    expect(stamp(saved)).toBe(stamp(row))
  } finally {
    await db.delete()
    await copy.delete()
  }
})
