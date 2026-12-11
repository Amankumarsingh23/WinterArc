import { schemas, type Row, type WinterDB } from '../../core/database'
import { localDay } from '../../core/dates'
import { mastery } from '../../core/skill-schema'
import { stampRow } from '../../core/identity'

export type Skill = Row<'skills'>
export type Domain = Row<'domains'>
export type Learning = Row<'learning'>
export type Stage = (typeof mastery)[number]
export const stage = (row?: Skill): Stage =>
  row?.mastery ??
  (row?.status === 'Not started' || !row ? 'Unexplored' : row.status)
export const legacyStage = (value: Stage): Skill['status'] =>
  value === 'Mastered'
    ? 'Applied'
    : value === 'Discovered' || value === 'Unexplored'
      ? 'Not started'
      : value
export const blank = {
  status: 'Not started',
  description: '',
  notes: '',
  evidence: '',
  prerequisites: [],
  books: [],
  chapters: [],
  sessions: [],
  resource: '',
} satisfies Partial<Skill>

export async function saveDomain(db: WinterDB, row: Domain) {
  await db.rows('domains').put(schemas.domains.parse(row))
}

async function requireConcepts(db: WinterDB, ids: string[]) {
  if ((await db.rows('skills').bulkGet(ids)).some((row) => !row))
    throw Error('A selected concept is unavailable.')
}

export async function saveConcept(
  db: WinterDB,
  input: Skill,
  initial?: Skill,
  date = localDay(Intl.DateTimeFormat().resolvedOptions().timeZone),
  arcId = initial?.arcId,
) {
  const row = schemas.skills.parse(input)
  await db.transaction(
    'rw',
    ['domains', 'skills', 'learning', 'arcs'],
    async () => {
      const latest = await db.rows('skills').get(row.id)
      if (latest?.updated !== initial?.updated)
        throw Error('This concept changed in another tab. Reopen it to edit.')
      const domain = await db.rows('domains').get(row.domainId)
      if (
        !domain ||
        domain.arcId !== row.arcId ||
        (latest && latest.arcId !== row.arcId)
      )
        throw Error(
          'Choose a domain from the same workspace or historical arc.',
        )
      if (arcId && !(await db.rows('arcs').get(arcId)))
        throw Error('The selected arc is unavailable.')
      const links = [
        row.parent,
        ...row.prerequisites,
        ...(row.related ?? []),
      ].filter((id): id is string => Boolean(id))
      if (links.includes(row.id))
        throw Error('A concept cannot link to itself.')
      await requireConcepts(db, links)
      for (const edge of ['parent', 'prerequisites'] as const) {
        const oldLinks =
          edge === 'parent' ? [latest?.parent] : (latest?.prerequisites ?? [])
        const pending = (
          edge === 'parent' ? [row.parent] : row.prerequisites
        ).filter((id): id is string => Boolean(id) && !oldLinks.includes(id))
        const visited = new Set<string>()
        while (pending.length) {
          const id = pending.pop()!
          if (id === row.id)
            throw Error(
              edge === 'parent'
                ? 'This parent would create a hierarchy cycle.'
                : 'This prerequisite would create a cycle.',
            )
          if (visited.has(id)) continue
          visited.add(id)
          const node = await db.rows('skills').get(id)
          if (node)
            pending.push(
              ...(edge === 'parent'
                ? node.parent
                  ? [node.parent]
                  : []
                : node.prerequisites),
            )
        }
      }
      await db.rows('skills').put(row)
      if (stage(row) !== stage(initial)) {
        await db.rows('learning').add(
          schemas.learning.parse({
            ...stampRow(),
            arcId,
            skillId: row.id,
            date,
            status: row.status,
            kind: 'mastery',
            from: stage(initial),
            to: stage(row),
          }),
        )
      }
    },
  )
}

export async function saveSession(db: WinterDB, input: Learning) {
  const row = schemas.learning.parse(input)
  await db.transaction(
    'rw',
    ['skills', 'arcs', 'expeditions', 'learning'],
    async () => {
      await requireConcepts(db, row.conceptIds ?? [row.skillId])
      if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
        throw Error('The selected arc is unavailable.')
      if (
        row.expeditionId &&
        !(await db.rows('expeditions').get(row.expeditionId))
      )
        throw Error('The selected expedition is unavailable.')
      const existing = await db.rows('learning').get(row.id)
      if (row.kind !== 'session' || (existing && existing.kind !== 'session'))
        throw Error('Mastery history stays with its original assessment.')
      await db.rows('learning').put(row)
    },
  )
}

export async function removeSession(db: WinterDB, id: string) {
  await db.transaction('rw', db.rows('learning'), async () => {
    if ((await db.rows('learning').get(id))?.kind === 'session')
      await db.rows('learning').delete(id)
  })
}

export async function saveExpedition(db: WinterDB, input: Row<'expeditions'>) {
  const row = schemas.expeditions.parse(input)
  await db.transaction('rw', ['skills', 'expeditions'], async () => {
    await requireConcepts(db, [
      ...row.prerequisites,
      ...row.checkpoints.flatMap((task) =>
        task.conceptId ? [task.conceptId] : [],
      ),
    ])
    await db.rows('expeditions').put(row)
  })
}

export async function saveEvidence(db: WinterDB, input: Row<'skillEvidence'>) {
  const row = schemas.skillEvidence.parse(input)
  await db.transaction('rw', ['skills', 'skillEvidence'], async () => {
    await requireConcepts(db, row.conceptIds)
    await db.rows('skillEvidence').put(row)
  })
}

export async function saveRevision(
  db: WinterDB,
  input: Row<'revisions'>,
  review?: Row<'skillReviews'>,
) {
  const revision = schemas.revisions.parse(input)
  await db.transaction(
    'rw',
    ['skills', 'revisions', 'skillReviews'],
    async () => {
      await requireConcepts(db, [revision.conceptId])
      const existing = await db
        .rows('revisions')
        .where('conceptId')
        .equals(revision.conceptId)
        .first()
      await db
        .rows('revisions')
        .put(
          existing
            ? { ...revision, id: existing.id, created: existing.created }
            : revision,
        )
      if (review) {
        if (revision.conceptId !== review.conceptId)
          throw Error('Review concept does not match its schedule.')
        await db.rows('skillReviews').add(schemas.skillReviews.parse(review))
      }
    },
  )
}

export function findConcepts(
  db: WinterDB,
  query = '',
  domain = '',
  status = '',
  page = 0,
) {
  const needle = query.trim().toLocaleLowerCase()
  const collection = domain
    ? db.rows('skills').where('domainId').equals(domain)
    : db.rows('skills').orderBy('name')
  return collection
    .filter(
      (row) =>
        (!status || stage(row) === status) &&
        (!needle ||
          [row.name, ...(row.aliases ?? []), ...(row.tags ?? [])].some(
            (value) => value.toLocaleLowerCase().includes(needle),
          )),
    )
    .offset(page * 24)
    .limit(25)
    .toArray()
}
