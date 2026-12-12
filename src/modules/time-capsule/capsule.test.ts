import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { WinterDB } from '../../core/database'
import { delivery } from '../../core/envelope'
import {
  archive,
  attachmentId,
  changeBox,
  changeLetter,
  dueShelf,
  replyDraft,
  saveDraft,
  todayIn,
} from './repository'

const written = '2024-02-01T04:30:00.000Z'
const stamp = (id: string) => ({ id, created: written, updated: written })

test('calendar dates handle leap day, a repeated clock hour and late openings', () => {
  const row = { sealed: written, opening: '2024-02-29' }
  const boundary = new Date('2024-02-29T05:00:00Z')
  expect(todayIn('America/New_York', new Date(+boundary - 1))).toBe(
    '2024-02-28',
  )
  expect(todayIn('America/New_York', boundary)).toBe('2024-02-29')
  expect(delivery(row, '2024-02-28')).toBe('Sealed')
  expect(delivery(row, '2024-02-29')).toBe('Ready to open')
  expect(delivery(row, '2026-10-20')).toBe('Ready to open')
  expect(todayIn('America/New_York', new Date('2026-11-01T05:30:00Z'))).toBe(
    todayIn('America/New_York', new Date('2026-11-01T06:30:00Z')),
  )
})

test('upgrades legacy letters without changing originals and restores metadata, collections and attachment bytes', async () => {
  const old = new Dexie('WinterArc')
  old
    .version(8)
    .stores({ letters: 'id,arcId', arcs: 'id,start', pictures: 'id' })
  const db = new WinterDB()
  const demo = new WinterDB(true)
  const arc = {
    ...stamp('archive'),
    name: 'Fictional archive',
    archived: true,
    start: '2024-01-01',
  }
  const blob = new Blob([Uint8Array.of(255, 216, 255, 217)], {
    type: 'image/jpeg',
  })
  const original = {
    ...stamp('old'),
    arcId: arc.id,
    title: 'Fictional envelope',
    opening: '2024-02-29',
    body: 'Private original phrase',
    sealed: written,
    color: 'Amber' as const,
    occasion: '',
    attachment: true,
  }
  try {
    await old.table('arcs').add(arc)
    await old.table('letters').add(original)
    await old
      .table('pictures')
      .add({ id: attachmentId(original.id), image: blob, thumbnail: blob })
    old.close()
    expect(await db.rows('letters').get(original.id)).toEqual(original)
    expect(await db.envelopes.get(original.id)).not.toHaveProperty('body')
    expect(await archive(db, { search: 'original phrase' })).toEqual([])
    await expect(
      changeLetter(db, original, 'open', { today: '2024-02-28' }),
    ).rejects.toThrow('not ready')
    const opened = (await changeLetter(db, original, 'open', {
      today: '2024-02-29',
    }))!
    expect(opened).toMatchObject({
      body: original.body,
      created: written,
      arcId: arc.id,
    })
    expect(opened.opened).toBeTruthy()
    expect(await archive(db, { search: 'original phrase' })).toHaveLength(1)
    const reply = await replyDraft(db, opened, 'reply')
    expect(reply).toMatchObject({ replyTo: opened.id, conversation: opened.id })
    const first = await saveDraft(
      db,
      {
        ...reply,
        arcId: undefined,
        title: 'A reply',
        body: 'Hidden reply phrase',
        condition: 'I visit the coast',
      },
      reply.updated,
    )
    const sealed = await saveDraft(
      db,
      first,
      first.updated,
      undefined,
      false,
      '2024-02-29',
    )
    expect((await dueShelf(db, '2024-02-29')).map((row) => row.id)).toContain(
      'reply',
    )
    expect(await archive(db, { search: 'hidden reply phrase' })).toEqual([])
    await expect(
      changeLetter(db, sealed, 'open', { today: '2024-02-29' }),
    ).rejects.toThrow('condition')
    await expect(
      saveDraft(db, { ...sealed, body: 'Changed' }, sealed.updated),
    ).rejects.toThrow('draft changed')
    expect(
      (
        await changeLetter(db, sealed, 'open', {
          today: '2024-02-29',
          conditionConfirmed: true,
        })
      )?.body,
    ).toBe('Hidden reply phrase')
    const box = {
      ...stamp('box'),
      title: 'Keepsake',
      introduction: 'Private',
      condition: 'Later',
      items: [
        { kind: 'photo' as const, value: 'deleted-source' },
        { kind: 'letter' as const, value: reply.id },
      ],
    }
    await db.rows('capsuleBoxes').add(box)
    await changeBox(db, box, 'seal', '2024-02-29')
    await db.rows('predictions').add({
      ...stamp('prediction'),
      title: 'A question',
      answer: 'Original answer',
      written: '2024-02-01',
      review: '2024-02-29',
      outcome: 'Changed plans',
    })
    await db.rows('interviews').bulkAdd(
      ['2024', '2025'].map((year) => ({
        ...stamp(year),
        date: year + '-02-01',
        kind: 'Annual' as const,
        answers: [
          { id: 'same-question', question: 'What matters?', answer: year },
        ],
      })),
    )
    expect(await demo.envelopes.count()).toBe(0)
    const backup = await readBackup(await makeBackup(db, written))
    expect(backup.version).toBe(10)
    await restore(demo, backup, 'replace')
    expect(await demo.snapshot()).toEqual(await db.snapshot())
    expect(await demo.envelopes.toArray()).toEqual(await db.envelopes.toArray())
    expect(
      await (
        await demo.pictures.get(attachmentId(original.id))
      )?.image.arrayBuffer(),
    ).toEqual(await blob.arrayBuffer())
  } finally {
    old.close()
    await db.delete()
    await demo.delete()
  }
})
