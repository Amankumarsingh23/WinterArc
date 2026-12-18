import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { WinterDB } from '../../core/database'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { historicalBounds, historicalDate } from '../../core/life-schema'
import { collect, explicitExcerpt, privateChoices } from '../press/reporting'
import {
  createDraft,
  monthPeriod,
  reportFor,
  saveEdition,
} from '../press/repository'
import {
  lifeSource,
  newLife,
  occurrenceWithin,
  overlaps,
  saveLife,
  selectSources,
  suggestions,
} from './repository'

it('preserves date precision, overlapping chapters and occurrence semantics', async () => {
  expect(historicalDate.safeParse('2023-02-29').success).toBe(false)
  expect(historicalDate.safeParse('2024-02').success).toBe(true)
  expect(historicalBounds('2024-02')).toEqual({
    from: '2024-02-01',
    to: '2024-02-29',
  })
  expect(occurrenceWithin('2024', '2024-02-01', '2024-02-29')).toBe(false)
  expect(occurrenceWithin('2024-02', '2024-02-01', '2024-02-29')).toBe(true)
  const db = new WinterDB(),
    demo = new WinterDB(true)
  try {
    const chapter = await saveLife(db, {
      ...newLife('Chapter'),
      title: 'The first fictional harbor',
      start: '2016',
      end: '2020-07',
      ongoing: false,
      order: 2,
    })
    const second = await saveLife(db, {
      ...newLife('Chapter'),
      title: 'A concurrent chapter',
      start: '2020-02',
      order: 1,
    })
    expect(overlaps(chapter, '2020-05-01', '2020-05-31')).toBe(true)
    expect(overlaps(second, '2020-05-01', '2020-05-31')).toBe(true)
    expect(overlaps(newLife('Chapter'), '2020-05-01', '2020-05-31')).toBe(false)
    await expect(
      saveLife(db, {
        ...newLife('Story'),
        title: 'Synthetic first',
        first: true,
      }),
    ).rejects.toThrow()
    const story = await saveLife(db, {
      ...newLife('Story'),
      title: 'Historical account',
      body: 'PRIVATE_HARBOR',
      start: '2020-05',
      chapters: [chapter.id, second.id],
    })
    const first = await saveLife(db, {
      ...newLife('Milestone'),
      title: 'First fictional crossing',
      first: true,
      start: '2020-05-02',
      chapters: [chapter.id],
    })
    const object = await saveLife(db, {
      ...newLife('Object'),
      title: 'A ferry ticket',
      refs: [{ table: 'lifeEntries', id: first.id }],
    })
    expect(await lifeSource(db, object.refs[0])).toMatchObject({
      label: first.title,
    })
    await db.rows('lifeEntries').delete(chapter.id)
    expect(await db.rows('lifeEntries').get(story.id)).toEqual(story)
    expect(await demo.rows('lifeEntries').count()).toBe(0)
    const backup = await readBackup(
      await makeBackup(db, '2026-12-12T12:00:00.000Z'),
    )
    expect(backup.version).toBe(22)
    await restore(demo, backup, 'replace')
    expect(await demo.rows('lifeEntries').get(story.id)).toEqual(story)
    const period = monthPeriod('2020-05')
    const reports = await collect(db, period, 'UTC')
    expect(JSON.stringify(reports)).not.toContain(story.body)
    expect(
      reports
        .find((row) => row.id === 'life')
        ?.metrics.find((metric) => metric.key === 'life-milestones')?.value,
    ).toBe(1)
    const choices = await privateChoices(db, period, 'lifeExcerpt', 'UTC', 0)
    expect(
      await explicitExcerpt(
        db,
        choices.find((ref) => ref.id === story.id)!,
      ),
    ).toMatchObject({ detail: story.body, sensitive: true })
    expect(
      await privateChoices(db, monthPeriod('2026-12'), 'lifeExcerpt', 'UTC', 0),
    ).toEqual([])
    const draft = await createDraft(db, 'Monthly', period, 'UTC')
    expect(draft.sections).not.toContain('life')
    const issue = await saveEdition(db, { ...draft, reports }, 'publish')
    await db.rows('lifeEntries').delete(first.id)
    expect(await lifeSource(db, object.refs[0])).toBeUndefined()
    expect(reportFor((await db.rows('pressEditions').get(issue.id))!)).toEqual(
      reportFor(issue),
    )
  } finally {
    await db.delete()
    await demo.delete()
  }
})

it('excludes hidden photographs and sealed letter bodies from chapter projections', async () => {
  const db = new WinterDB()
  const stamp = {
    created: '2024-02-12T00:00:00.000Z',
    updated: '2024-02-12T00:00:00.000Z',
  }
  try {
    await db.rows('memories').bulkAdd([
      {
        ...stamp,
        id: 'hidden',
        kind: 'gallery',
        date: '2024-02-12',
        caption: 'Hidden shore',
        location: '',
        tags: [],
        bytes: 0,
        hidden: true,
      },
      {
        ...stamp,
        id: 'visible',
        kind: 'gallery',
        date: '2024-02-13',
        caption: 'Visible shore',
        location: '',
        tags: [],
        bytes: 0,
      },
    ])
    expect(await suggestions(db, '2024-02-01', '2024-02-29')).toEqual([
      { table: 'memories', id: 'visible' },
    ])
    expect(await selectSources(db, 'memories', 'shore')).toMatchObject([
      { id: 'visible' },
    ])
    expect(
      await lifeSource(db, { table: 'memories', id: 'hidden' }),
    ).toBeUndefined()
    await db.rows('letters').add({
      ...stamp,
      id: 'sealed',
      title: 'PRIVATE_SEALED',
      body: 'PRIVATE_BODY',
      opening: '2030-01-01',
      occasion: '',
      color: 'Mint',
      attachment: false,
      sealed: stamp.created,
    })
    expect(
      await lifeSource(db, { table: 'letters', id: 'sealed' }),
    ).toBeUndefined()
    expect(await selectSources(db, 'letters', '2024')).toEqual([])
  } finally {
    await db.delete()
  }
})
