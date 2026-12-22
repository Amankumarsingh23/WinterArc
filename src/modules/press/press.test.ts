import 'fake-indexeddb/auto'
import { blank as blankDream, save as saveDream } from '../dreams/repository'
import { expect, it } from 'vitest'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { envelope } from '../../core/envelope'
import { WinterDB } from '../../core/database'
import { collect, explicitExcerpt, privateChoices, ref } from './reporting'
import {
  archive,
  createDraft,
  comparisonHeading,
  reportCutoff,
  monthPeriod,
  previousPeriod,
  publishableSources,
  reportFor,
  saveEdition,
} from './repository'

const clock = '2024-02-29T18:30:00.000Z'
const stamp = (id: string) => ({ id, created: clock, updated: clock })

it('reports a reread without counting a second unique completion or copying reflections', async () => {
 const db=new WinterDB()
 try{
 await db.rows('books').put({...stamp('book'),title:'Test book',author:'Writer',category:'Technical',total:30,current:30,starting:0,start:'2023-01-01',completed:'2023-01-02',status:'Completed',journeys:[{id:'again',kind:'Reread',status:'Finished',initial:0,start:'2024-02-10',completed:'2024-02-11',reflection:'PRIVATE interpretation'}]})
 const section=(await collect(db,monthPeriod('2024-02'),'Asia/Kolkata')).find(s=>s.id==='literary')!
 expect(section.metrics.find(m=>m.key==='books')?.value).toBe(0)
 expect(JSON.stringify(section)).toContain('Reread completed')
 expect(JSON.stringify(section)).not.toContain('PRIVATE interpretation')
 }finally {await db.delete()}
})

it('reports local calendar dates, explicit arc ownership and known zero separately from unknown minutes', async () => {
  const db = new WinterDB()
  try {
    expect(monthPeriod('2024-02')).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
    })
    expect(previousPeriod(monthPeriod('2024-01')).from).toBe('2023-12-01')
    expect(previousPeriod(monthPeriod('2024-02'), 1).to).toBe('2023-02-28')
    await db.rows('reading').bulkPut([
      {
        ...stamp('own'),
        arcId: 'arc',
        date: '2024-02-29',
        bookId: 'book',
        from: 0,
        to: 15,
        pages: 15,
        chapters: [],
      },
      {
        ...stamp('foreign'),
        arcId: 'other',
        date: '2024-02-29',
        bookId: 'book',
        from: 0,
        to: 12,
        pages: 12,
        chapters: [],
      },
    ])
    await db.envelopes.put(
      envelope({
        ...stamp('sealed'),
        title: 'Fictional letter',
        arcId: 'arc',
        opening: '2040-01-01',
        sealed: clock,
        color: 'Mint',
      }),
    )
    const feb = await collect(
      db,
      { ...monthPeriod('2024-02'), arcId: 'arc' },
      'Asia/Kolkata',
    )
    const march = await collect(
      db,
      { ...monthPeriod('2024-03'), arcId: 'arc' },
      'Asia/Kolkata',
    )
    const metrics = (rows: typeof feb, id: string) =>
      Object.fromEntries(
        rows
          .find((row) => row.id === id)!
          .metrics.map((row) => [row.key, row.value]),
      )
    expect(metrics(feb, 'literary')).toMatchObject({
      pages: 15,
      books: 0,
      'reading-time': null,
    })
    expect(feb.find((row) => row.id === 'letters')?.status).toBe('empty')
    expect(march.find((row) => row.id === 'letters')?.status).toBe('recorded')
    const sealed = ref('openedLetter', 'sealed', 'Fictional correspondence', {
      sensitive: true,
    })
    expect(
      await privateChoices(
        db,
        monthPeriod('2024-03'),
        'openedLetter',
        'Asia/Kolkata',
        0,
      ),
    ).toEqual([])
    await expect(explicitExcerpt(db, sealed)).rejects.toThrow(
      'Only opened correspondence',
    )
  } finally {
    await db.delete()
  }
})

it('deduplicates monthly slots and preserves published figures, privacy, corrections and issue cards through ZIP v10', async () => {
  const db = new WinterDB()
  const restored = new WinterDB(true)
  try {
    const period = monthPeriod('2024-02')
    const [draft, duplicate] = await Promise.all([
      createDraft(db, 'Monthly', period, 'UTC'),
      createDraft(db, 'Monthly', period, 'UTC'),
    ])
    expect(duplicate.id).toBe(draft.id)
    const selected = ref('journal', 'passage', 'Private excerpt', {
      sensitive: true,
      detail: 'Fictional confidential excerpt',
    })
    const withheld = ref('journal', 'withheld', 'Withheld excerpt', {
      sensitive: true,
    })
    const reports = await collect(db, period, 'UTC')
    const editorial = reports.find((report) => report.id === 'editorial')!
    editorial.sources = [selected, withheld]
    const saved = await saveEdition(db, {
      ...draft,
      reports,
      selections: [selected.key],
      excerpts: [selected],
      coverStory: 'Fictional draft prose',
    })
    const issue = await saveEdition(db, saved, 'publish')
    expect(issue.reports).toEqual([])
    const snapshot = reportFor(issue)
    await saveDream(db, {...blankDream(), title:'Fictional voyage',status:'Fulfilled',completed:'2024-02-05'})
    expect((await collect(db,period,'UTC')).find(r=>r.id==='dreams')?.metrics[0].value).toBe(1)
    expect(snapshot.some(r=>r.id==='dreams')).toBe(false)
    expect(snapshot.some(r=>r.id==='creativity')).toBe(false)
    expect(snapshot.some(r=>r.id==='travel')).toBe(false)
    const {savePlace,saveJourney}=await import('../explorer/repository')
    const {stampRow}=await import('../../core/identity')
    await savePlace(db,{...stampRow('harbour'),title:'Private harbour',category:'Park',status:'Visited',tags:[],home:false,local:false,favorite:false,archived:false})
    await saveJourney(db,{...stampRow(),title:'Private journey',start:'2024-02-01',end:'2024-02-01',status:'Completed',archived:false,stops:[{id:'stop',date:'2024-02-01',placeId:'harbour'}]})
    expect((await collect(db,period,'UTC')).find(r=>r.id==='travel')?.metrics[0].value).toBe(1)
    const play=await import('../playground/repository')
    await play.save(db,'hobbies',{...stampRow('kite'),title:'Kites',category:'Craft',status:'Active',tags:[],entries:[]})
    await play.save(db,'hobbySessions',{...stampRow(),title:'Fictional flight',hobbyId:'kite',date:'2024-02-10'})
    expect((await collect(db,period,'UTC')).find(r=>r.id==='creativity')?.metrics[0].value).toBe(1)
    expect(reportFor((await db.rows('pressEditions').get(issue.id))!)).toEqual(snapshot)
    expect(snapshot.find((row) => row.id === 'editorial')?.sources).toEqual([
      selected,
    ])
    expect(
      publishableSources(
        issue,
        snapshot.find((row) => row.id === 'editorial')!,
        true,
      ),
    ).toEqual([])
    await db.rows('reading').put({
      ...stamp('later'),
      date: '2024-02-01',
      bookId: 'book',
      from: 0,
      to: 5,
      pages: 5,
      chapters: [],
    })
    expect(reportFor((await db.rows('pressEditions').get(issue.id))!)).toEqual(
      snapshot,
    )
    await expect(
      saveEdition(db, { ...saved, headline: 'Stale edit' }, 'correct'),
    ).rejects.toThrow('changed in another tab')
    const corrected = await saveEdition(
      db,
      { ...issue, reports: snapshot, headline: 'A corrected February' },
      'correct',
    )
    expect(corrected).toMatchObject({
      published: issue.published,
      revision: 1,
      coverStory: 'Fictional draft prose',
    })
    const clean = await saveEdition(db, corrected, 'redact')
    expect(clean.excerpts).toEqual([])
    expect(JSON.stringify(clean.snapshot)).not.toContain(selected.detail)
    await db.rows('reading').delete('later')
    const backup = await readBackup(await makeBackup(db, clock))
    expect(backup.version).toBe(28)
    await restore(restored, backup, 'replace')
    expect(await restored.rows('pressEditions').get(clean.id)).toEqual(clean)
    expect(await archive(restored, { state: 'Published' }, 0)).toMatchObject([
      { headline: clean.headline },
    ])
  } finally {
    await db.delete()
    await restored.delete()
  }
})

it('keeps count-only episodes and legacy practice separate from identified records', async () => {
  const db = new WinterDB()
  try {
    const day = '2024-02-29'
    const screening = {
      date: day,
      mediaId: 'series',
      arcId: 'arc',
      minutes: 15,
      season: 1,
    }
    await db.rows('watch').bulkPut([
      {
        ...stamp('first'),
        ...screening,
        episodeIds: [1, 2],
        outcome: 'watched',
      },
      {
        ...stamp('overlap'),
        ...screening,
        episodeIds: [2, 3],
        outcome: 'completed',
      },
      {
        ...stamp('partial'),
        ...screening,
        episodeIds: [4],
        outcome: 'partial',
      },
      {
        ...stamp('returned'),
        ...screening,
        episodeIds: [1],
        outcome: 'completed',
        rewatch: true,
      },
      { ...stamp('counted'), ...screening, episodes: 5 },
    ])
    await db.rows('dsa').put({
      ...stamp('legacy'),
      date: day,
      mode: 'Quick',
      arcId: 'arc',
      count: 7,
    })
    await db.rows('learning').put({
      ...stamp('multi'),
      date: day,
      arcId: 'arc',
      skillId: 'one',
      conceptIds: ['one', 'two'],
      status: 'Learning',
      kind: 'session',
      minutes: 40,
    })
    const reports = await collect(
      db,
      monthPeriod('2024-02'),
      'UTC',
      monthPeriod('2024-01'),
    )
    const metrics = (id: string) =>
      Object.fromEntries(
        reports
          .find((row) => row.id === id)!
          .metrics.map((row) => [row.key, row.value]),
      )
    expect(metrics('cinema')).toMatchObject({
      episodes: 3,
      'episode-counts': 5,
      partials: 1,
      rewatches: 1,
      cycles: 2,
      'watch-time': 75,
    })
    expect(metrics('coding')).toMatchObject({ legacy: 7, solves: 0 })
    expect(metrics('intellectual')).toMatchObject({
      'concepts-studied': 2,
      study: 1,
      'study-time': 40,
    })
    expect(reports.find((row) => row.id === 'historical')).toMatchObject({
      status: 'empty',
      metrics: [],
    })
  } finally {
    await db.delete()
  }
})

it('caps reporting at the recorded day and identifies explicitly selected future photographs', async () => {
  const db = new WinterDB()
  try {
    const period = monthPeriod('2024-02')
    await db.rows('reading').bulkPut([
      {
        ...stamp('last-included'),
        date: '2024-02-15',
        bookId: 'book',
        from: 0,
        to: 15,
        pages: 15,
        chapters: [],
      },
      {
        ...stamp('future'),
        date: '2024-02-16',
        bookId: 'book',
        from: 15,
        to: 99,
        pages: 84,
        chapters: [],
      },
    ])
    await db.rows('memories').put({
      ...stamp('future-photo'),
      date: '2024-02-22',
      caption: 'Upcoming event photograph',
      location: '',
      tags: [],
      bytes: 0,
    })
    const cutoff = reportCutoff(period, '2024-02-15')
    const reports = await collect(
      db,
      period,
      'UTC',
      previousPeriod(period),
      cutoff,
    )
    expect(reports.find((r) => r.id === 'literary')?.metrics).toContainEqual({
      key: 'pages',
      label: 'Pages read',
      value: 15,
    })
    expect(reports.find((r) => r.id === 'photographs')?.sources).toEqual([])
    expect(reports.find((r) => r.id === 'historical')?.title).toBe(
      'Previous Month',
    )
    expect(
      await privateChoices(db, period, 'photo', 'UTC', 0, cutoff),
    ).toMatchObject([
      { id: 'future-photo', date: '2024-02-22', sensitive: true },
    ])
    expect(comparisonHeading(period, previousPeriod(period, 1))).toBe(
      'A Year Ago',
    )
    expect(
      comparisonHeading(period, { from: '2023-01-01', to: '2023-03-01' }),
    ).toBe('Historical comparison')
    expect(
      comparisonHeading(
        { from: '2024-01-01', to: '2024-12-31' },
        { from: '2023-01-01', to: '2023-12-31' },
      ),
    ).toBe('A Year Ago')
    expect(
      (
        await collect(db, monthPeriod('2024-03'), 'UTC', undefined, cutoff)
      ).every((r) => r.status === 'empty'),
    ).toBe(true)
  } finally {
    await db.delete()
  }
})
