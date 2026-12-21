import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { expect, test } from 'vitest'
import { pictureKey } from '../../core/attachment-record'
import { makeBackup, readBackup, restore, zipFiles } from '../../core/backup'
import { keys, WinterDB, type Data } from '../../core/database'
import { loggedDays, scope, series } from './model'
import { villageProgress } from './village-data'

const date = '2026-12-06'
const timestamp = date + 'T12:00:00.000Z'
const stamp = (id: string) => ({ id, created: timestamp, updated: timestamp })
const owned = (id: string) => ({ ...stamp(id), arcId: 'era' })
const daily = (id: string) => ({ ...owned(id), date })
const jpeg = new Blob([Uint8Array.of(255, 216, 255, 217)], {
  type: 'image/jpeg',
})
const rows: Data = {
  lifeEntries: [],
  keepsakes: [],
  yearbooks: [],
  yearbookStyles: [],
  moneyAccounts: [], moneyCategories: [], moneyTransactions: [], moneyHoldings: [], moneyValuations: [], moneyRates: [], moneyBudgets: [], moneyRecurring: [], moneyGoals: [], moneyCompensation: [], moneyPolicies: [], moneyTaxYears: [], moneyJournal: [],
  hobbies: [], creativeProjects: [], experiments: [], hobbySessions: [], places: [], journeys: [], adminInbox: [], adminDocuments: [], adminCases: [], adminAppointments: [], adminPossessions: [], adminWarranties: [], adminService: [], adminResidences: [], adminMemberships: [], adminTemplates: [], adminRuns: [], adminHandbook: [], adminEmergency: [], adminAudits: [], adminReminders: [], circlePeople: [], circleGroups: [], circleBonds: [], circleMoments: [], circleShared: [], circleOccasions: [], circleGifts: [], circleIntentions: [], circleGratitude: [], circleHeritage: [], careerExperiences: [], careerProjects: [], careerAchievements: [], careerCredentials: [], careerGoals: [], careerOpportunities: [], careerDecisions: [], careerReviews: [], careerResumes: [], careerStories: [], careerJournal: [], calendarEvents: [], dreams: [],
  brainEntries: [],
  brainCollections: [],
  pressEditions: [],
  problems: [],
  attempts: [],
  patterns: [],
  practiceRoadmaps: [],
  practiceContests: [],
  capsuleBoxes: [],
  predictions: [],
  interviews: [],
  expeditions: [],
  skillEvidence: [],
  revisions: [],
  skillReviews: [],
  vitalityEntries: [],
  vitalityLibrary: [],
  photoCollections: [],
  cinemaAwards: [],
  readingGoals: [],
  commonplace: [],
  arcs: [
    { ...stamp('era'), name: 'Original era', start: date, archived: false },
    {
      ...stamp('archive'),
      name: 'Archived era',
      start: '2025-01-01',
      end: '2025-12-31',
      archived: true,
    },
  ],
  books: [
    {
      ...owned('book'),
      title: 'A systems book',
      author: 'A writer',
      category: 'Technical',
      total: 300,
      starting: 0,
      current: 110,
      start: date,
      status: 'Reading',
    },
  ],
  chapters: [
    {
      ...owned('chapter'),
      bookId: 'book',
      title: 'Storage',
      number: 1,
      first: 1,
      last: 100,
    },
  ],
  reading: [
    {
      ...daily('session'),
      bookId: 'book',
      from: 0,
      to: 110,
      pages: 110,
      chapters: ['chapter'],
    },
  ],
  dsa: [{ ...daily('practice'), mode: 'Quick', count: 25 }],
  media: [
    { ...owned('movie'), title: 'Snowfall', type: 'Movie', status: 'Watching' },
  ],
  watch: [{ ...daily('viewing'), mediaId: 'movie', minutes: 42 }],
  weight: [{ ...daily('weight'), kg: 70.1 }],
  journal: [
    { ...daily('journal'), mood: 'Calm', moment: 'Walked after sunset' },
  ],
  activities: [{ ...daily('activity'), title: 'Walked' }],
  settings: [
    {
      ...stamp('preferences'),
      id: 'preferences',
      name: 'Reader',
      zone: 'Asia/Kolkata',
      theme: 'Dark',
      animation: true,
      active: 'era',
    },
  ],
  achievements: [{ ...owned('era'), unlocked: ['First Chapter'], cabin: 7 }],
  memories: [
    {
      ...daily('photo'),
      caption: 'Walk',
      location: '',
      tags: ['walk'],
      bytes: jpeg.size * 2,
    },
  ],
  domains: [{ ...owned('domain'), name: 'Systems' }],
  skills: [
    {
      ...owned('skill'),
      domainId: 'domain',
      name: 'Storage',
      status: 'Understood',
      description: '',
      notes: '',
      evidence: '',
      prerequisites: [],
      books: ['book'],
      chapters: ['chapter'],
      sessions: ['session'],
      resource: '',
      started: date,
      understood: date,
    },
  ],
  learning: [{ ...daily('learned'), skillId: 'skill', status: 'Understood' }],
  letters: [
    {
      ...owned('letter'),
      title: 'A winter',
      body: 'The original letter',
      opening: '2099-01-01',
      occasion: '',
      color: 'Mint',
      attachment: true,
      sealed: timestamp,
    },
  ],
  village: [
    { ...owned('unlock'), milestone: 'gallery:1', unlocked: timestamp },
  ],
}

// The deployed v3 index definitions are deliberately pinned here.
const deployedV3 = {
  arcs: 'id,start',
  books: 'id,arcId',
  chapters: 'id,arcId,bookId',
  reading: 'id,arcId,date,bookId,[arcId+date]',
  dsa: 'id,arcId,date',
  media: 'id,arcId',
  watch: 'id,arcId,date,mediaId,[arcId+date]',
  weight: 'id,arcId,date',
  journal: 'id,arcId,date',
  activities: 'id,arcId,date',
  settings: 'id',
  achievements: 'id,arcId',
  memories: 'id,arcId,&[arcId+date]',
  pictures: 'id',
  domains: 'id,arcId',
  skills: 'id,arcId,domainId',
  learning: 'id,arcId,skillId',
  letters: 'id,arcId',
  village: 'id,arcId,&[arcId+milestone]',
}

function metrics(data: Data) {
  const arc = scope(data, 'era')
  return {
    days: loggedDays(arc),
    activity: series(arc, date, date),
    plots: villageProgress(arc).plots.map((plot) => [
      plot.id,
      plot.level,
      plot.current,
    ]),
  }
}

test('opens every deployed v3 store in place and round-trips the whole workspace into isolated storage', async () => {
  const original = new Dexie('WinterArc')
  const db = new WinterDB()
  const isolated = new WinterDB(true)
  original.version(3).stores(deployedV3)
  const pictures = [
    pictureKey('memory', 'photo'),
    pictureKey('letter', 'letter'),
  ].map((id) => ({ id, image: jpeg, thumbnail: jpeg }))
  try {
    const legacyKeys = keys.filter((key) => key in deployedV3)
    for (const key of legacyKeys) await original.table(key).bulkAdd(rows[key])
    await original.table('pictures').bulkAdd(pictures)
    const expected = {
      ...rows,
      ...Object.fromEntries(
        await Promise.all(
          legacyKeys.map(async (key) => [
            key,
            await original.table(key).toArray(),
          ]),
        ),
      ),
    }
    original.close()

    expect(await db.snapshot()).toEqual(expected)
    expect(db.name).toBe('WinterArc')
    expect(db.verno).toBe(24)
    expect(db.tables.map((table) => table.name).sort()).toEqual(
      [...Object.keys(deployedV3), 'keepsakes', 'yearbooks', 'yearbookStyles', 'readingGoals', 'commonplace', 'cinemaAwards', 'photoCollections', 'vitalityEntries', 'vitalityLibrary', 'expeditions', 'skillEvidence', 'revisions', 'skillReviews', 'envelopes', 'capsuleBoxes', 'predictions', 'interviews', 'problems', 'attempts', 'patterns', 'practiceRoadmaps', 'practiceContests', 'pressEditions', 'issueCards', 'brainEntries', 'brainCollections', 'lifeEntries', 'calendarEvents', 'dreams', 'importJournal', 'hobbies', 'creativeProjects', 'experiments', 'hobbySessions', 'places', 'journeys', 'moneyAccounts', 'moneyCategories', 'moneyTransactions', 'moneyHoldings', 'moneyValuations', 'moneyRates', 'moneyBudgets', 'moneyRecurring', 'moneyGoals', 'moneyCompensation', 'moneyPolicies', 'moneyTaxYears', 'moneyJournal', 'moneyRollups', 'careerExperiences', 'careerProjects', 'careerAchievements', 'careerCredentials', 'careerGoals', 'careerOpportunities', 'careerDecisions', 'careerReviews', 'careerResumes', 'careerStories', 'careerJournal', 'circlePeople', 'circleGroups', 'circleBonds', 'circleMoments', 'circleShared', 'circleOccasions', 'circleGifts', 'circleIntentions', 'circleGratitude', 'circleHeritage', 'adminInbox', 'adminDocuments', 'adminCases', 'adminAppointments', 'adminPossessions', 'adminWarranties', 'adminService', 'adminResidences', 'adminMemberships', 'adminTemplates', 'adminRuns', 'adminHandbook', 'adminEmergency', 'adminAudits', 'adminReminders'].sort(),
    )
    expect(metrics(await db.snapshot())).toEqual(metrics(expected))
    expect(metrics(expected).activity[0]).toMatchObject({
      tech: 110,
      solved: 25,
      mins: 42,
      kg: 70.1,
    })
    expect(
      villageProgress(scope(expected, 'era')).plots.find(
        (plot) => plot.id === 'gallery',
      )?.level,
    ).toBe(1)

    const backup = await makeBackup(db, timestamp)
    const files = unzipSync(new Uint8Array(await backup.arrayBuffer()))
    const manifest = JSON.parse(strFromU8(files['manifest.json']))
    manifest.version = 2
    delete manifest.data.commonplace
    delete manifest.data.readingGoals
    delete manifest.data.cinemaAwards
    delete manifest.data.photoCollections
    files['manifest.json'] = strToU8(JSON.stringify(manifest))
    await restore(isolated, await readBackup(await zipFiles(files)), 'replace')
    expect(isolated.name).toBe('WinterArcDemo')
    expect(await isolated.snapshot()).toEqual(expected)
    expect(metrics(await isolated.snapshot())).toEqual(metrics(expected))
    for (const expectedPicture of pictures) {
      for (const source of [db, isolated]) {
        const picture = await source.pictures.get(expectedPicture.id)
        expect(await picture?.image.arrayBuffer()).toEqual(
          await jpeg.arrayBuffer(),
        )
        expect(await picture?.thumbnail.arrayBuffer()).toEqual(
          await jpeg.arrayBuffer(),
        )
      }
    }
    expect(await db.snapshot()).toEqual(expected)
  } finally {
    original.close()
    await Promise.all([db.delete(), isolated.delete()])
  }
})
