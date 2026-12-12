import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { WinterDB } from '../../core/database'
import {
  arcReport,
  editorialSummary,
  practiceReport,
} from '../../core/phase-two-reporting'
import { saveArc, saveJournal, selectPrimary } from '../arcs/repository'
import {
  saveAttempt,
  saveContest,
  saveLegacyDsa,
  savePattern,
  saveProblem,
  saveRoadmap,
} from './repository'
import {
  applyPreview,
  filePreview,
  onlinePreview,
  submissionsPreview,
} from './platform-import'

const day = '2026-04-03'
const stamp = (id: string) => ({
  id,
  created: day + 'T12:00:00Z',
  updated: day + 'T12:00:00Z',
})
const first = {
  ...stamp('old-arc'),
  name: 'Past arc',
  start: '2026-03-01',
  end: '2026-05-01',
  archived: true,
}
const legacy = {
  ...stamp('legacy-counter'),
  arcId: first.id,
  date: day,
  mode: 'Quick' as const,
  count: 19,
}
const problem = {
  ...stamp('canonical'),
  title: 'Fictional two pointers',
  platform: 'Codeforces' as const,
  externalId: '123:A',
  status: 'Practising' as const,
  patternIds: [],
  conceptIds: [],
  tags: [],
  favourite: false,
  notes: 'Private problem notes',
}

test('preserves v9 history, independent practice, overlapping arcs, snapshot totals and ZIP v9 recovery', async () => {
  const old = new Dexie('WinterArc')
  old.version(9).stores({
    arcs: 'id,start',
    dsa: 'id,arcId,date',
    village: 'id,arcId,&[arcId+milestone]',
    journal: 'id,arcId,date',
    pictures: 'id',
    letters: 'id,arcId',
    envelopes: 'id',
    memories: 'id,arcId,date',
  })
  const db = new WinterDB()
  const demo = new WinterDB(true)
  const village = {
    ...stamp('unlock'),
    arcId: first.id,
    milestone: 'gallery:1',
    unlocked: stamp('x').created,
  }
  const bytes = new Blob([Uint8Array.of(255, 216, 255, 217)], {
    type: 'image/jpeg',
  })
  try {
    await old.table('arcs').add(first)
    await old.table('dsa').add(legacy)
    await old.table('village').add(village)
    await old.table('memories').add({
      ...stamp('photo'),
      arcId: first.id,
      date: day,
      caption: 'Fictional landscape',
      location: '',
      tags: [],
      bytes: 8,
    })
    await old
      .table('pictures')
      .add({ id: 'memory/photo', image: bytes, thumbnail: bytes })
    old.close()
    expect(await db.rows('dsa').get(legacy.id)).toEqual(legacy)
    expect(await db.rows('village').get(village.id)).toEqual(village)
    const active = {
      ...stamp('active'),
      name: 'Fictional learning arc',
      start: day,
      archived: false,
      state: 'Active' as const,
      milestones: [
        {
          id: 'first-checkpoint',
          date: day,
          title: 'Fictional milestone',
          editorial: true,
        },
      ],
    }
    await saveArc(db, active, true)
    const planned = {
      ...stamp('planned'),
      name: 'Fictional next arc',
      start: day,
      archived: false,
      state: 'Active' as const,
    }
    await saveArc(db, planned, true)
    expect(selectPrimary(await db.rows('arcs').toArray())?.id).toBe(planned.id)
    expect(await db.rows('arcs').get(active.id)).toMatchObject({
      state: 'Paused',
    })
    await saveJournal(db, 'journal', {
      ...stamp('journal'),
      date: day,
      mood: 'Calm',
      notes: 'Private fictional excerpt',
    })
    await expect(
      saveJournal(db, 'journal', {
        ...stamp('duplicate'),
        date: day,
        mood: 'Calm',
      }),
    ).rejects.toThrow('already exists')
    await saveJournal(db, 'journal', {
      ...stamp('arc-journal'),
      arcId: first.id,
      date: day,
      mood: 'Bright',
    })
    await savePattern(db, {
      ...stamp('two-pointer'),
      title: 'Two pointers',
      conceptIds: [],
    })
    await expect(
      savePattern(db, {
        ...stamp('two-pointer'),
        title: 'Two pointers',
        conceptIds: [],
        parent: 'two-pointer',
      }),
    ).rejects.toThrow('ancestor')
    await saveProblem(db, { ...problem, patternIds: ['two-pointer'] })
    await expect(
      saveProblem(db, {
        ...problem,
        ...stamp('duplicate-problem'),
        externalId: '123:a',
      }),
    ).rejects.toThrow('already belongs')
    await saveProblem(db, {
      ...problem,
      ...stamp('custom'),
      platform: 'Custom',
      externalId: undefined,
    })
    await saveRoadmap(db, {
      ...stamp('roadmap'),
      title: 'Fictional roadmap',
      state: 'Active',
      items: [
        {
          id: 'task',
          title: 'Compare approaches',
          problemId: problem.id,
          patternId: 'two-pointer',
          done: true,
        },
      ],
    })
    await saveContest(db, {
      ...stamp('contest'),
      title: 'Fictional contest',
      start: '2026-04-03T15:00:00Z',
      zone: 'Asia/Kolkata',
      platform: 'Codeforces',
      status: 'Participated',
      rank: 31,
      before: 1100,
      after: 1140,
      attempted: [problem.id],
      solved: [problem.id],
      upsolve: [],
    })
    await saveAttempt(db, {
      ...stamp('session-a'),
      date: day,
      problemId: problem.id,
      outcome: 'Solved',
      guidance: 'Independent',
      contestId: 'contest',
      roadmapId: 'roadmap',
      minutes: 20,
      mistakes: 'Private practice text',
    })
    await saveAttempt(db, {
      ...stamp('session-b'),
      date: '2026-04-04',
      arcId: first.id,
      problemId: problem.id,
      outcome: 'Solved',
      revision: true,
      upsolved: true,
    })
    await saveLegacyDsa(db, legacy)
    const range = { from: day, to: '2026-04-05' }
    expect(await practiceReport(db, range)).toMatchObject({
      unique: 1,
      newlySolved: 1,
      resolves: 1,
      attempts: 2,
      revisions: 1,
      upsolved: 1,
      legacyAggregate: 19,
      minutes: 20,
      patterns: { 'two-pointer': 1 },
      contests: [{ after: 1140 }],
      roadmaps: [{ total: 1, done: 1 }],
    })
    expect(
      await practiceReport(db, { ...range, arcId: first.id }),
    ).toMatchObject({ unique: 1, newlySolved: 0, resolves: 1, attempts: 1 })
    const summary = await editorialSummary(db, range)
    expect(summary).toMatchObject({
      journalCount: 2,
      excerpts: [],
      milestones: [{ id: 'first-checkpoint', arcId: active.id }],
    })
    expect(JSON.stringify(summary)).not.toContain('Private')
    expect(
      (await editorialSummary(db, range, { journalIds: ['journal'] })).excerpts,
    ).toMatchObject([{ id: 'journal', text: 'Private fictional excerpt' }])
    expect(await arcReport(db, { ...range, arcId: first.id })).toMatchObject({
      photos: 1,
      journal: 1,
    })
    expect(await demo.rows('attempts').count()).toBe(0)
    const backup = await readBackup(
      await makeBackup(db, stamp('backup').created),
    )
    expect(backup.version).toBe(10)
    await restore(demo, backup, 'replace')
    expect(await demo.snapshot()).toEqual(await db.snapshot())
    expect(
      await (await demo.pictures.get('memory/photo'))?.image.arrayBuffer(),
    ).toEqual(await bytes.arrayBuffer())
  } finally {
    old.close()
    await db.delete()
    await demo.delete()
  }
})

test('platform previews validate public data and import repeated submissions once', async () => {
  const db = new WinterDB(true)
  try {
    const manual = filePreview(
      JSON.stringify([
        {
          platform: 'Codeforces',
          externalId: '123:A',
          title: 'Fictional original title',
        },
      ]),
    )
    expect(() => filePreview('[{"title":"Missing identifiers"}]')).toThrow()
    expect(await applyPreview(db, manual)).toBe(1)
    expect(await applyPreview(db, manual)).toBe(0)
    const online = submissionsPreview(
      [
        {
          id: 42,
          creationTimeSeconds: 1775235600,
          verdict: 'OK',
          problem: {
            contestId: 123,
            index: 'A',
            name: 'Different remote title',
          },
        },
      ],
      'Asia/Kolkata',
    )
    expect(await applyPreview(db, online)).toBe(1)
    expect(await applyPreview(db, online)).toBe(0)
    expect(await db.rows('problems').count()).toBe(1)
    expect((await db.rows('problems').toArray())[0].title).toBe(
      'Fictional original title',
    )
    expect(await db.rows('attempts').count()).toBe(1)
    await expect(
      onlinePreview(
        'submissions',
        'fictional',
        1,
        'UTC',
        async () =>
          new Response(
            JSON.stringify({
              status: 'FAILED',
              comment: 'Call limit exceeded',
            }),
          ),
      ),
    ).rejects.toThrow('Call limit exceeded')
  } finally {
    await db.delete()
  }
})
