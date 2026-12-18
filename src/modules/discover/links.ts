import type { Key, WinterDB } from '../../core/database'
import { brainTargets } from '../../core/brain-schema'
import { lifeTargets } from '../../core/life-schema'
import { sources as dreamSources } from '../../core/dream-schema'
import { careerRefTables } from '../../core/career-schema'
import { circleRefTables } from '../../core/circle-schema'
import { adminRefTables } from '../../core/admin-schema'
import { refKey, type Ref } from './records'

/**
 * Explicit, user-created cross-world links. Atlas already stores links as `{table, id}` lists on the
 * record that makes them; this adds or removes one entry through the owning world's own save
 * function, so its validation, edit history and concurrency checks apply. No link store is added and
 * no record is ever copied. Removing a link never touches the record it pointed to.
 */
const career = ['careerExperiences', 'careerProjects', 'careerAchievements', 'careerCredentials', 'careerGoals', 'careerStories'] as const
const circle = ['circleMoments', 'circleHeritage', 'circleOccasions', 'circleGifts', 'circleIntentions', 'circleGratitude'] as const
const admin = ['adminHandbook', 'adminPossessions', 'adminDocuments', 'adminCases', 'adminAppointments', 'adminRuns', 'adminResidences', 'adminWarranties', 'adminMemberships', 'adminService', 'adminTemplates', 'adminEmergency'] as const
export const linkTargets: Partial<Record<Key, readonly string[]>> = {
  brainEntries: brainTargets,
  lifeEntries: lifeTargets,
  dreams: dreamSources,
  ...Object.fromEntries(career.map((k) => [k, careerRefTables])),
  ...Object.fromEntries(circle.map((k) => [k, circleRefTables])),
  ...Object.fromEntries(admin.map((k) => [k, adminRefTables])),
}
const targetsOf = (table: string) => (linkTargets as Record<string, readonly string[] | undefined>)[table]
export const canLink = (from: Ref, to?: Ref) => !!targetsOf(from.table) && (!to || targetsOf(from.table)!.includes(to.table))

type Row = Record<string, unknown> & { id: string; updated: string; refs: Ref[] }
async function write(db: WinterDB, from: Ref, change: (refs: Ref[]) => Ref[]) {
  const row = (await db.table(from.table).get(from.id)) as Row | undefined
  if (!row) throw Error('That record is no longer available.')
  const refs = change(row.refs ?? [])
  if (from.table === 'brainEntries') {
    const { saveEntry } = await import('../brain/repository')
    return saveEntry(db, { ...row, refs } as never, true)
  }
  if (from.table === 'lifeEntries') {
    const { saveLife } = await import('../life/repository')
    return saveLife(db, { ...row, refs } as never, true)
  }
  if (from.table === 'dreams') {
    const { save } = await import('../dreams/repository')
    return save(db, { ...row, refs } as never)
  }
  if ((career as readonly string[]).includes(from.table)) {
    const { save } = await import('../career/repository')
    return save(db, from.table as never, { refs }, row as never, 'Connection changed')
  }
  if ((circle as readonly string[]).includes(from.table)) {
    const { save } = await import('../circle/repository')
    return save(db, from.table as never, { refs }, row as never, 'Connection changed')
  }
  const { save } = await import('../admin/repository')
  return save(db, from.table as never, { refs }, row as never, 'Connection changed')
}

/** Adds a documented link from one record to another. Duplicates and self-links are refused. */
export async function addLink(db: WinterDB, from: Ref, to: Ref) {
  if (!canLink(from, to)) throw Error('This record cannot link to that kind of record.')
  if (from.table === to.table && from.id === to.id) throw Error('A record cannot link to itself.')
  if (!(await db.table(to.table).get(to.id))) throw Error('That record is no longer available.')
  return write(db, from, (refs) => {
    if (refs.some((r) => refKey(r) === refKey(to))) throw Error('These records are already linked.')
    return [...refs, { table: to.table, id: to.id }]
  })
}

/** Removes a documented link. The record it pointed to is left exactly as it was. */
export async function removeLink(db: WinterDB, from: Ref, to: Ref) {
  if (!canLink(from)) throw Error('This record does not store links.')
  return write(db, from, (refs) => refs.filter((r) => refKey(r) !== refKey(to)))
}
