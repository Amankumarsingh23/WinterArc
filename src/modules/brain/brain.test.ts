import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { collect, explicitExcerpt, privateChoices } from '../press/reporting'
import {
  createDraft,
  monthPeriod,
  reportFor,
  saveEdition,
} from '../press/repository'
import {
  importNotes,
  newEntry,
  parseNotes,
  resolveSource,
  saveEntry,
} from './repository'

it('keeps canonical notes, immutable decisions, advisory references, and portable import identity', async () => {
  const db = new WinterDB()
  const demo = new WinterDB(true)
  try {
    const note = await saveEntry(db, {
      ...newEntry('Note', 'First thought'),
      title: 'A note',
      collections: ['fictional-research'],
    })
    await db.rows('brainCollections').add({
      id: 'fictional-research',
      title: 'Fictional research',
      description: '',
      favorite: true,
      created: note.created,
      updated: note.updated,
      order: [note.id],
    })
    const decision = await saveEntry(db, {
      ...newEntry('Decision', 'Choose a path'),
      date: '2026-12-01',
      decision: {
        context: 'Original context',
        options: 'A or B',
        information: 'Known facts',
        assumptions: 'Recorded assumptions',
        uncertainties: 'Weather',
        expected: 'A',
        chosen: 'B',
        reasoning: 'Tradeoffs',
      },
    })
    const linked = await saveEntry(db, {
      ...decision,
      refs: [{ table: 'brainEntries', id: note.id }],
      decision: { ...decision.decision!, expected: 'Revised' },
      reviews: [
        {
          at: '2026-12-04T00:00:00.000Z',
          outcome: 'B',
          reflection: 'Learned something',
        },
      ],
    })
    expect(linked.decision?.expected).toBe('A')
    expect(linked.reviews).toHaveLength(1)
    expect(await resolveSource(db, linked.refs[0])).toMatchObject({
      label: 'A note',
    })
    await db.rows('brainEntries').delete(note.id)
    expect(await resolveSource(db, linked.refs[0])).toBeUndefined()
    await expect(saveEntry(db, note, true)).rejects.toThrow('deleted')
    const parsed = parseNotes(
      JSON.stringify({ format: 'atlas-notes-v1', entries: [note, note] }),
    )
    expect(await importNotes(db, parsed)).toBe(1)
    expect(await importNotes(db, parsed)).toBe(0)
    expect(await demo.rows('brainEntries').count()).toBe(0)
    await restore(
      demo,
      await readBackup(await makeBackup(db, '2026-12-05T00:00:00.000Z')),
      'replace',
    )
    expect(await demo.rows('brainEntries').get(decision.id)).toEqual(linked)
    expect(
      await demo
        .rows('brainEntries')
        .where('collections')
        .equals('fictional-research')
        .primaryKeys(),
    ).toEqual([note.id])
    expect(
      await demo.rows('brainCollections').get('fictional-research'),
    ).toMatchObject({ order: [note.id] })
    expect(demo.verno).toBe(21)
  } finally {
    await db.delete()
    await demo.delete()
  }
})

it('counts Second Brain entries without leaking prose and reads content only after explicit selection', async () => {
  const db = new WinterDB()
  try {
    const stamp = '2026-12-03T12:00:00.000Z'
    const note = await saveEntry(db, {
      ...newEntry('Idea', 'PRIVATE_BRAIN_FIXTURE'),
      created: stamp,
      updated: stamp,
    })
    const period = monthPeriod('2026-12')
    const reports = await collect(db, period, 'UTC')
    const findings = reports.find((row) => row.id === 'ideas')
    expect(
      findings?.metrics.find((row) => row.key === 'brain-ideas')?.value,
    ).toBe(1)
    expect(JSON.stringify(reports)).not.toContain(note.body)
    const [ref] = await privateChoices(db, period, 'brainExcerpt', 'UTC', 0)
    expect(ref?.detail).toBeUndefined()
    expect(await explicitExcerpt(db, ref)).toMatchObject({
      detail: note.body,
      sensitive: true,
    })
    const draft = await createDraft(db, 'Monthly', period, 'UTC')
    expect(draft.sections).not.toContain('ideas')
    const issue = await saveEdition(db, { ...draft, reports }, 'publish')
    expect(reportFor(issue).find((row) => row.id === 'ideas')).toEqual(findings)
  } finally {
    await db.delete()
  }
})
