import { validReadingRange } from './reading-range'
import { z } from 'zod'
import type { Zippable, Unzipped } from 'fflate'
import { pictureKey, type Picture } from './attachment-record'
import { issueCard } from './issue-card'
import { envelope } from './envelope'
import { problemKey } from './relationships'
import { keys, schemas, type Data, type Key, type WinterDB } from './database'
import { validateMoney } from './money-rules'
import { validateCircle } from './circle-schema'
import { adminKeys, validateAdmin } from './admin-schema'
import { rollupsOf } from './money-rollups'

/** Life Admin stores: absent from older backups, so each defaults to empty. */
const adminData = Object.fromEntries(adminKeys.map((k) => [k, z.array(schemas[k]).default([])])) as { [K in (typeof adminKeys)[number]]: z.ZodDefault<z.ZodArray<(typeof schemas)[K]>> }
export const backupSchema = z.object({
  version: z.literal(1),
  exported: z.iso.datetime(),
  data: z.object({
    arcs: z.array(schemas.arcs),
    books: z.array(schemas.books),
    chapters: z.array(schemas.chapters),
    reading: z.array(schemas.reading),
    dsa: z.array(schemas.dsa),
    media: z.array(schemas.media),
    watch: z.array(schemas.watch),
    weight: z.array(schemas.weight),
    lifeEntries: z.array(schemas.lifeEntries).default([]),
    keepsakes: z.array(schemas.keepsakes).default([]),
    yearbooks: z.array(schemas.yearbooks).default([]),
    yearbookStyles: z.array(schemas.yearbookStyles).default([]),
    ...adminData,
    circlePeople: z.array(schemas.circlePeople).default([]),
    circleGroups: z.array(schemas.circleGroups).default([]),
    circleBonds: z.array(schemas.circleBonds).default([]),
    circleMoments: z.array(schemas.circleMoments).default([]),
    circleShared: z.array(schemas.circleShared).default([]),
    circleOccasions: z.array(schemas.circleOccasions).default([]),
    circleGifts: z.array(schemas.circleGifts).default([]),
    circleIntentions: z.array(schemas.circleIntentions).default([]),
    circleGratitude: z.array(schemas.circleGratitude).default([]),
    circleHeritage: z.array(schemas.circleHeritage).default([]),
    careerExperiences: z.array(schemas.careerExperiences).default([]),
    careerProjects: z.array(schemas.careerProjects).default([]),
    careerAchievements: z.array(schemas.careerAchievements).default([]),
    careerCredentials: z.array(schemas.careerCredentials).default([]),
    careerGoals: z.array(schemas.careerGoals).default([]),
    careerOpportunities: z.array(schemas.careerOpportunities).default([]),
    careerDecisions: z.array(schemas.careerDecisions).default([]),
    careerReviews: z.array(schemas.careerReviews).default([]),
    careerResumes: z.array(schemas.careerResumes).default([]),
    careerStories: z.array(schemas.careerStories).default([]),
    careerJournal: z.array(schemas.careerJournal).default([]),
    moneyAccounts: z.array(schemas.moneyAccounts).default([]),
    moneyCategories: z.array(schemas.moneyCategories).default([]),
    moneyTransactions: z.array(schemas.moneyTransactions).default([]),
    moneyHoldings: z.array(schemas.moneyHoldings).default([]),
    moneyValuations: z.array(schemas.moneyValuations).default([]),
    moneyRates: z.array(schemas.moneyRates).default([]),
    moneyBudgets: z.array(schemas.moneyBudgets).default([]),
    moneyRecurring: z.array(schemas.moneyRecurring).default([]),
    moneyGoals: z.array(schemas.moneyGoals).default([]),
    moneyCompensation: z.array(schemas.moneyCompensation).default([]),
    moneyPolicies: z.array(schemas.moneyPolicies).default([]),
    moneyTaxYears: z.array(schemas.moneyTaxYears).default([]),
    moneyJournal: z.array(schemas.moneyJournal).default([]),
    places: z.array(schemas.places).default([]),
    hobbies: z.array(schemas.hobbies).default([]),
    creativeProjects: z.array(schemas.creativeProjects).default([]),
    experiments: z.array(schemas.experiments).default([]),
    hobbySessions: z.array(schemas.hobbySessions).default([]),
    journeys: z.array(schemas.journeys).default([]),
    dreams: z.array(schemas.dreams).refine(rows => rows.filter(row => row.selected).length <= 30).default([]),
    calendarEvents: z.array(schemas.calendarEvents).default([]),
    brainEntries: z.array(schemas.brainEntries).default([]),
    brainCollections: z.array(schemas.brainCollections).default([]),
    pressEditions: z.array(schemas.pressEditions).default([]),
    problems: z.array(schemas.problems).default([]),
    attempts: z.array(schemas.attempts).default([]),
    patterns: z.array(schemas.patterns).default([]),
    practiceRoadmaps: z.array(schemas.practiceRoadmaps).default([]),
    practiceContests: z.array(schemas.practiceContests).default([]),
    capsuleBoxes: z.array(schemas.capsuleBoxes).default([]),
    predictions: z.array(schemas.predictions).default([]),
    interviews: z.array(schemas.interviews).default([]),
    expeditions: z.array(schemas.expeditions).default([]),
    skillEvidence: z.array(schemas.skillEvidence).default([]),
    revisions: z.array(schemas.revisions).default([]),
    skillReviews: z.array(schemas.skillReviews).default([]),
    vitalityEntries: z.array(schemas.vitalityEntries).default([]),
    vitalityLibrary: z.array(schemas.vitalityLibrary).default([]),
    journal: z.array(schemas.journal),
    activities: z.array(schemas.activities),
    settings: z.array(schemas.settings),
    achievements: z.array(schemas.achievements),
    readingGoals: z.array(schemas.readingGoals).default([]),
    commonplace: z.array(schemas.commonplace).default([]),
    cinemaAwards: z.array(schemas.cinemaAwards).default([]),
    memories: z.array(schemas.memories).default([]),
    photoCollections: z.array(schemas.photoCollections).default([]),
    domains: z.array(schemas.domains).default([]),
    skills: z.array(schemas.skills).default([]),
    learning: z.array(schemas.learning).default([]),
    letters: z.array(schemas.letters).default([]),
    village: z.array(schemas.village).default([]),
  }),
})
const zipSchema = backupSchema.extend({
  version: z.union([
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
    z.literal(7),
    z.literal(8),
    z.literal(9),
    z.literal(10),
    z.literal(11),
    z.literal(12),
    z.literal(13), z.literal(14), z.literal(15), z.literal(16), z.literal(17), z.literal(18), z.literal(19), z.literal(20), z.literal(21), z.literal(22), z.literal(23), z.literal(24), z.literal(25), z.literal(26), z.literal(27), z.literal(28),
  ]),
  checksums: z.record(z.string(), z.string().regex(/^[\da-f]{64}$/)),
})
export type Backup = {
  version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28
  exported: string
  data: Data
  pictures?: Picture[]
}
/**
 * The version written now. Older builds refuse a version they do not know before reading any record, and that
 * refusal is the only protection they have: they drop unknown fields without saying so. So the version rises
 * whenever a backup can hold something the previous build would refuse, misread or drop, even when no store changes.
 * v21 (Release 8): the People & Relationships and Practical Life newspaper departments, and Atlas Inbox processing.
 * v22 (Phase 7A): newspaper layouts, typed pieces, crops and external drafts. Release 8 refuses the new layout
 *   version with a technical message at best, and would drop a crop or a purpose without saying so.
 * v23 (Phase 7B): saved keepsakes. Phase 7A would accept the archive and drop every one of them without a word.
 * v24 (Phase 7C): yearbooks and saved styles, for the same reason.
 */
export const backupVersion = 28
const maxArchive = 1_000_000_000
/**
 * Awards are worked out from an arc's records. Builds before Release 8 noted awards for the arc that a Replace
 * had just removed, and a workspace with such a row could not be restored again. The row describes nothing.
 */
const withoutStrayAwards = (data: Data): Data => {
  const arcs = new Set(data.arcs.map((row) => row.id))
  return { ...data, achievements: data.achievements.filter((row) => arcs.has(row.arcId)) }
}
const maxManifest = 50_000_000
const attachmentIds = (data: Data) => [
  ...data.memories.map((r) => pictureKey('memory', r.id)),
  ...data.letters
    .filter((r) => r.attachment)
    .map((r) => pictureKey('letter', r.id)),
]
const pathFor = (id: string, kind: string) =>
  'pictures/' + encodeURIComponent(id) + '/' + kind + '.jpg'
async function checksum(bytes: ArrayBuffer) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  )
}

export async function zipFiles(files: Zippable) {
  const { zip } = await import('fflate')
  return new Promise<Blob>((resolve, reject) =>
    zip(files, (error, bytes) => {
      if (error) reject(error)
      else
        resolve(new Blob([Uint8Array.from(bytes)], { type: 'application/zip' }))
    }),
  )
}

export async function makeBackup(db: WinterDB, exported: string) {
  const { strToU8 } = await import('fflate')
  const [data, pictures] = await db.transaction('r', db.tables, async () => {
    const data = withoutStrayAwards(await db.snapshot())
    return [data, await db.pictures.bulkGet(attachmentIds(data))] as const
  })
  const files: Zippable = {}
  const checksums: Record<string, string> = {}
  for (const picture of pictures) {
    if (!picture) throw Error('A photo attachment is missing.')
    for (const kind of ['image', 'thumbnail'] as const) {
      const path = pathFor(picture.id, kind)
      const bytes = await picture[kind].arrayBuffer()
      checksums[path] = await checksum(bytes)
      files[path] = [new Uint8Array(bytes), { level: 0 }]
    }
  }
  // Version 28 joins Phase 7 (keepsakes, yearbooks, 22-24) with the Library fields of Release 8 builds (25-27).
  // Every combined archive is written as 28, so no earlier reader can open it and silently drop a part of it.
  const version = backupVersion
  const manifest = strToU8(JSON.stringify({ version, exported, data, checksums }))
  if (manifest.byteLength > maxManifest) throw Error('The workspace record manifest exceeds 50 MB.')
  files['manifest.json'] = manifest
  return zipFiles(files)
}

export async function readBackup(file: Blob): Promise<Backup> {
  if (file.size > maxArchive) throw Error('The archive exceeds 1 GB.')
  const signature = new Uint8Array(await file.slice(0, 4).arrayBuffer())
  if (signature[0] !== 80 || signature[1] !== 75) {
    if (file.size > 50_000_000) throw Error('The JSON backup exceeds 50 MB.')
    return parseBackup(await file.text())
  }
  const { unzip, strFromU8 } = await import('fflate')
  let total = 0,
    invalid = false
  const names = new Set<string>()
  const bytes = new Uint8Array(await file.arrayBuffer())
  const files = await new Promise<Unzipped>((resolve, reject) =>
    unzip(
      bytes,
      {
        filter: (entry) => {
          total += entry.originalSize
          if (
            names.has(entry.name) ||
            total > maxArchive ||
            entry.originalSize >
              (entry.name === 'manifest.json' ? maxManifest : 5_000_000)
          )
            invalid = true
          names.add(entry.name)
          return !invalid
        },
      },
      (error, result) =>
        error
          ? reject(Error('Could not read the ZIP archive.'))
          : resolve(result),
    ),
  )
  if (invalid || !files['manifest.json'])
    throw Error('The archive has an invalid manifest or file list.')
  const manifest = JSON.parse(strFromU8(files['manifest.json']))
  if (![2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, backupVersion].includes(manifest?.version))
    throw Error('This ZIP backup version is unsupported.')
  const backup = zipSchema.parse(manifest)
  backup.data = withoutStrayAwards(backup.data)
  validateData(backup.data)
  const ids = attachmentIds(backup.data)
  if (
    names.size !== 1 + ids.length * 2 ||
    Object.keys(backup.checksums).length !== ids.length * 2
  )
    throw Error('The archive file list does not match its manifest.')
  const pictures = ids.map((id) => {
    const read = (kind: string) => {
      const content = files[pathFor(id, kind)]
      if (
        !content ||
        content[0] !== 255 ||
        content[1] !== 216 ||
        content.at(-2) !== 255 ||
        content.at(-1) !== 217
      )
        throw Error('A photo attachment is missing or damaged.')
      return new Blob([Uint8Array.from(content)], { type: 'image/jpeg' })
    }
    return { id, image: read('image'), thumbnail: read('thumbnail') }
  })
  const expectedSizes = new Map(
    backup.data.memories.map((row) => [
      pictureKey('memory', row.id),
      row.bytes,
    ]),
  )
  for (const picture of pictures) {
    const expected = expectedSizes.get(picture.id)
    if (
      expected !== undefined &&
      expected !== picture.image.size + picture.thumbnail.size
    )
      throw Error('A photo attachment does not match its manifest.')
    for (const kind of ['image', 'thumbnail'] as const) {
      const blob = picture[kind]
      if (
        (await checksum(await blob.arrayBuffer())) !==
        backup.checksums[pathFor(picture.id, kind)]
      )
        throw Error('A photo attachment failed its integrity check.')
      if (typeof createImageBitmap === 'function') {
        const image = await createImageBitmap(blob).catch(() => {
          throw Error('A photo attachment could not be decoded.')
        })
        image.close()
      }
    }
  }
  return { ...backup, pictures }
}
export function identity(key: Key, row: Data[Key][number]) {
  if (key === 'pressEditions' && 'slot' in row) return row.slot
  if (key === 'journal' && 'mood' in row)
    return JSON.stringify([row.arcId ?? null, row.date])
  if (
    (key === 'problems' || key === 'practiceContests') &&
    'identity' in row &&
    row.identity
  )
    return row.identity
  if (key === 'attempts' && 'submission' in row && row.submission)
    return row.submission
  if (key === 'revisions' && 'conceptId' in row) return row.conceptId
  if (key === 'moneyBudgets' && 'period' in row && 'lines' in row) return row.period + '|' + row.currency
  if (key === 'weight' && 'kg' in row)
    return JSON.stringify([row.arcId ?? null, row.date])
  if (key === 'memories' && 'caption' in row && 'date' in row)
    return 'kind' in row && row.kind === 'gallery'
      ? JSON.stringify(['gallery', row.id])
      : JSON.stringify(['daily', row.arcId ?? null, row.date])
  if (
    (key === 'weight' || key === 'journal') &&
    'date' in row &&
    'arcId' in row
  )
    return [row.arcId, row.date].join('|')
  if (key === 'dsa' && 'date' in row && 'arcId' in row && 'mode' in row)
    return [
      row.arcId,
      row.date,
      row.mode,
      row.mode === 'Detailed' ? problemKey(row) : '',
      row.revision ?? false,
    ].join('|')
  if (key === 'village' && 'milestone' in row && 'arcId' in row)
    return JSON.stringify([row.arcId, row.milestone])
  if (key === 'achievements' && 'arcId' in row) return row.arcId
  return row.id
}
export function validateData(data: Data) {
  if (data.dreams.filter(row => row.selected).length > 30) throw Error('This merge would exceed 30 selected dreams. Deselect some before merging.')
  const arcs = new Set(data.arcs.map((r) => r.id))
  const photos = new Set(data.memories.map((row) => row.id))
  if (
    data.memories.some((row) => row.galleryArcId && !arcs.has(row.galleryArcId))
  )
    throw Error('A gallery photograph references a missing arc.')
  const albums = new Set(
    data.photoCollections
      .filter((row) => row.kind === 'album')
      .map((row) => row.id),
  )
  if (
    data.photoCollections.some(
      (row) =>
        row.photos.some((id) => !photos.has(id)) ||
        (row.albumId && (!albums.has(row.albumId) || row.albumId === row.id)),
    )
  )
    throw Error('A collection references a missing photograph or album.')
  const places = new Set(data.places.map(p=>p.id))
  const hobbies=new Set(data.hobbies.map(h=>h.id))
  const creations=new Set(data.creativeProjects.map(p=>p.id))
  const sessions=new Set(data.hobbySessions.map(s=>s.id))
  if([...data.creativeProjects,...data.experiments,...data.hobbySessions].some(r=>r.hobbyId&&!hobbies.has(r.hobbyId))||
    data.hobbySessions.some(s=>s.projectId&&!creations.has(s.projectId))||data.experiments.some(e=>e.sessionId&&!sessions.has(e.sessionId))) throw Error('Missing Playground reference.')
  if(data.journeys.some(j=>j.stops.some(s=>!places.has(s.placeId)))) throw Error('A journey references a missing place.')
  validateMoney(data)
  validateCircle(data)
  validateAdmin(data)
  const books = new Map(data.books.map((r) => [r.id, r]))
  const chapters = new Map(data.chapters.map((r) => [r.id, r]))
  const media = new Map(data.media.map((r) => [r.id, r]))
  for (const key of keys) {
    const rows = data[key]
    if (
      new Set(rows.map((r) => r.id)).size !== rows.length ||
      new Set(rows.map((r) => identity(key, r))).size !== rows.length
    )
      throw Error('Duplicate ' + key + ' records.')
    if (
      rows.some(
        (r) => 'arcId' in r && r.arcId !== undefined && !arcs.has(r.arcId),
      )
    )
      throw Error('A ' + key + ' record references a missing arc.')
  }
  if (data.settings.some((r) => r.active && !arcs.has(r.active)))
    throw Error('The active arc is missing.')
  if (
    data.chapters.some(
      (c) =>
        !books.has(c.bookId) ||
        (Boolean(books.get(c.bookId)?.total) &&
          c.last > books.get(c.bookId)!.total),
    )
  )
    throw Error('A chapter has a missing book or invalid page range.')
  if (data.books.some(b=>b.journeys?.some(j=>j.arcId && !arcs.has(j.arcId))))
    throw Error('A reading journey references a missing arc.')
  if (data.settings.some(s=>{
    const t=s.readingTimer
    return t && (!books.has(t.bookId) || (t.journeyId && !books.get(t.bookId)?.journeys?.some(j=>j.id===t.journeyId)))
  })) throw Error('A timer references a missing journey.')
  if (data.reading.some(r=>{
    const book=books.get(r.bookId)
    return !book || !validReadingRange(book,r) ||
      r.chapters.some(id=>chapters.get(id)?.bookId!==r.bookId)
  }))
    throw Error('A reading session references a missing book, page or chapter.')
  if (
    data.readingGoals.some(
      (row) => row.kind === 'book' && !books.has(row.bookId!),
    )
  )
    throw Error('A reading goal references a missing book.')
  if (
    data.commonplace.some(
      (row) =>
        !books.has(row.bookId) ||
        (row.journeyId && !books.get(row.bookId)?.journeys?.some(j=>j.id===row.journeyId)) ||
        (row.chapterId && chapters.get(row.chapterId)?.bookId !== row.bookId),
    )
  )
    throw Error('A commonplace entry references a missing book or chapter.')
  if (data.watch.some((r) => !media.has(r.mediaId)))
    throw Error('A watch session references a missing title.')
  if (data.cinemaAwards.some((r) => r.mediaId && !media.has(r.mediaId)))
    throw Error('A cinema award references a missing title.')
  const domains = new Map(data.domains.map((r) => [r.id, r.arcId]))
  const skills = new Map(data.skills.map((r) => [r.id, r.arcId]))
  if (
    data.skills.some(
      (r) =>
        !domains.has(r.domainId) ||
        domains.get(r.domainId) !== r.arcId ||
        [r.parent, ...r.prerequisites, ...(r.related ?? [])].some(
          (id) => id && (id === r.id || !skills.has(id)),
        ),
    )
  )
    throw Error('A skill references a missing domain or concept.')
  if (
    data.learning.some(
      (r) =>
        !skills.has(r.skillId) ||
        (!r.kind && skills.get(r.skillId) !== r.arcId) ||
        (r.conceptIds ?? []).some((id) => !skills.has(id)),
    )
  )
    throw Error('Learning history references a missing skill.')
  const expeditionIds = new Set(data.expeditions.map((row) => row.id))
  if (
    data.expeditions.some((row) =>
      [
        ...row.prerequisites,
        ...row.checkpoints.flatMap((task) =>
          task.conceptId ? [task.conceptId] : [],
        ),
      ].some((id) => !skills.has(id)),
    ) ||
    data.learning.some(
      (row) => row.expeditionId && !expeditionIds.has(row.expeditionId),
    ) ||
    data.skillEvidence.some((row) =>
      row.conceptIds.some((id) => !skills.has(id)),
    ) ||
    [...data.revisions, ...data.skillReviews].some(
      (row) => !skills.has(row.conceptId),
    ) ||
    new Set(data.revisions.map((row) => row.conceptId)).size !==
      data.revisions.length
  )
    throw Error(
      'Skill Universe records contain a missing or duplicate reference.',
    )
  const problems = new Set(data.problems.map((row) => row.id))
  const patterns = new Set(data.patterns.map((row) => row.id))
  const roadmaps = new Set(data.practiceRoadmaps.map((row) => row.id))
  const contests = new Set(data.practiceContests.map((row) => row.id))
  if (
    data.problems.some(
      (row) =>
        row.patternIds.some((id) => !patterns.has(id)) ||
        row.conceptIds.some((id) => !skills.has(id)),
    ) ||
    data.patterns.some(
      (row) =>
        (row.parent && !patterns.has(row.parent)) ||
        row.conceptIds.some((id) => !skills.has(id)),
    ) ||
    data.attempts.some(
      (row) =>
        !problems.has(row.problemId) ||
        (row.roadmapId && !roadmaps.has(row.roadmapId)) ||
        (row.contestId && !contests.has(row.contestId)),
    ) ||
    data.practiceRoadmaps.some(
      (row) =>
        (row.expeditionId && !expeditionIds.has(row.expeditionId)) ||
        row.items.some(
          (item) =>
            (item.problemId && !problems.has(item.problemId)) ||
            (item.patternId && !patterns.has(item.patternId)),
        ),
    ) ||
    data.practiceContests.some((row) =>
      [...row.attempted, ...row.solved, ...row.upsolve].some(
        (id) => !problems.has(id),
      ),
    )
  )
    throw Error('Algorithm Workshop records include an unavailable reference.')
  for (const values of [
    data.problems.map((row) => row.identity),
    data.practiceContests.map((row) => row.identity),
    data.attempts.map((row) => row.submission),
  ]) {
    const known = values.filter(Boolean)
    if (known.length !== new Set(known).size)
      throw Error(
        'Algorithm Workshop contains a duplicate external identifier.',
      )
  }
  if (
    new Set(data.pressEditions.map((row) => row.slot)).size !==
    data.pressEditions.length
  )
    throw Error('The backup contains duplicate newspaper issue slots.')
  return data
}
export function parseBackup(raw: string): Backup {
  const backup = backupSchema.parse(JSON.parse(raw))
  backup.data = withoutStrayAwards(backup.data)
  validateData(backup.data)
  if (attachmentIds(backup.data).length)
    throw Error('Photo attachments require a ZIP backup.')
  return backup
}
export async function restore(
  db: WinterDB,
  backup: Backup,
  mode: 'merge' | 'replace',
) {
  await db.transaction('rw', db.tables, async () => {
    const current = withoutStrayAwards(await db.snapshot())
    const result = Object.fromEntries(
      keys.map((key) => {
        if (mode === 'replace') return [key, backup.data[key]]
        const existing = new Set(current[key].map((row) => identity(key, row))),
          ids = new Set(current[key].map((row) => row.id))
        return [
          key,
          [
            ...current[key],
            ...backup.data[key].filter(
              (row) => !existing.has(identity(key, row)) && !ids.has(row.id),
            ),
          ],
        ]
      }),
    ) as Data
    validateData(result)
    const existingPictures = new Set(
      mode === 'merge' ? attachmentIds(current) : [],
    )
    const incoming = new Map(
      (backup.pictures ?? []).map((row) => [row.id, row]),
    )
    const additions = attachmentIds(result)
      .filter((id) => !existingPictures.has(id))
      .map((id) => {
        const picture = incoming.get(id)
        if (!picture) throw Error('A photo attachment is missing.')
        return picture
      })
    if (mode === 'replace') await db.pictures.clear()
    await db.table('importJournal').clear()
    await db.issueCards.clear()
    await db.issueCards.bulkPut(result.pressEditions.map(issueCard))
    await db.envelopes.clear()
    await db.envelopes.bulkPut(result.letters.map(envelope))
    await db.pictures.bulkPut(additions)
    for (const key of keys) {
      await db.rows(key).clear()
      await db.rows(key).bulkPut(result[key])
    }
    // Derived ledger rollups are rebuilt from the restored canonical transactions.
    await db.moneyRollups.clear()
    await db.moneyRollups.bulkPut(rollupsOf(result.moneyTransactions))
  })
}
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function exportCsv(
  data: Data,
  key: 'reading' | 'dsa' | 'watch' | 'weight',
) {
  const rows = data[key].map((row) => ({
    ...row,
    label:
      'bookId' in row
        ? data.books.find((b) => b.id === row.bookId)?.title
        : 'mediaId' in row
          ? data.media.find((m) => m.id === row.mediaId)?.title
          : undefined,
  }))
  const headers = [
    ...new Set(['date', ...rows.flatMap((row) => Object.keys(row))]),
  ]
  const quote = (value: unknown) =>
    '"' +
    String(
      typeof value === 'string' && /^[\t\r\n ]*[=+@-]/.test(value)
        ? "'" + value
        : (value ?? ''),
    ).replaceAll('"', '""') +
    '"'
  return [
    headers,
    ...rows.map((row) =>
      headers.map((header) => (row as Record<string, unknown>)[header]),
    ),
  ]
    .map((row) => row.map(quote).join(','))
    .join('\r\n')
}
