import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'
import { makeBackup, readBackup, restore } from '../../core/backup'
import { WinterDB } from '../../core/database'
import { learningEvent, report } from './analytics'
import {
  blank,
  findConcepts,
  removeSession,
  saveConcept,
  saveEvidence,
  saveExpedition,
  saveRevision,
  saveSession,
  stage,
} from './repository'

const date = '2026-10-22'
const stamp = (id: string) => ({
  id,
  created: date + 'T12:00:00Z',
  updated: date + 'T12:00:00Z',
})
const arc = {
  ...stamp('historic'),
  name: 'Historical',
  start: date,
  archived: true,
}
const historicalDomain = { ...stamp('art'), name: 'Photography', arcId: arc.id }
const lifetimeDomain = { ...stamp('tech'), name: 'Engineering' }
const legacySkill = {
  ...stamp('light'),
  ...blank,
  name: 'Available light',
  domainId: historicalDomain.id,
  arcId: arc.id,
  status: 'Understood' as const,
  books: ['book'],
  sessions: ['reading'],
}
const modern = {
  ...stamp('light-meter'),
  ...blank,
  name: 'Light meter',
  aliases: ['Photometer'],
  domainId: lifetimeDomain.id,
  prerequisites: [legacySkill.id],
}
const prior = {
  ...stamp('legacy-event'),
  arcId: arc.id,
  skillId: legacySkill.id,
  date,
  status: 'Understood' as const,
}

test('upgrades canonical records, validates cross-domain links and restores all skill collections', async () => {
  const old = new Dexie('WinterArc')
  old.version(7).stores({
    arcs: 'id,start',
    domains: 'id,arcId',
    skills: 'id,arcId,domainId',
    learning: 'id,arcId,skillId',
  })
  const db = new WinterDB()
  const demo = new WinterDB(true)
  try {
    await old.table('arcs').add(arc)
    await old.table('domains').add(historicalDomain)
    await old.table('skills').add(legacySkill)
    await old.table('learning').add(prior)
    old.close()
    expect(await db.rows('skills').get(legacySkill.id)).toEqual(legacySkill)
    expect(await db.rows('learning').get(prior.id)).toEqual(prior)
    expect(stage(await db.rows('skills').get(legacySkill.id))).toBe(
      'Understood',
    )
    await db.rows('domains').add(lifetimeDomain)
    await saveConcept(db, {
      ...modern,
      parent: legacySkill.id,
      related: [legacySkill.id],
    })
    await expect(
      saveConcept(db, { ...legacySkill, parent: modern.id }, legacySkill),
    ).rejects.toThrow('hierarchy cycle')
    await expect(
      saveConcept(
        db,
        { ...legacySkill, prerequisites: [modern.id] },
        legacySkill,
      ),
    ).rejects.toThrow('prerequisite would create a cycle')
    await expect(
      saveConcept(db, { ...legacySkill, related: ['missing'] }, legacySkill),
    ).rejects.toThrow('unavailable')
    const assessed = {
      ...legacySkill,
      mastery: 'Discovered' as const,
      status: 'Not started' as const,
    }
    await saveConcept(db, assessed, legacySkill, date, arc.id)
    expect(
      await db.rows('learning').where('kind').equals('mastery').first(),
    ).toMatchObject({ from: 'Understood', to: 'Discovered', arcId: arc.id })
    expect((await findConcepts(db, 'photometer')).map((row) => row.id)).toEqual(
      [modern.id],
    )
    const expedition = {
      ...stamp('trip'),
      title: 'Light study',
      objective: '',
      state: 'Active' as const,
      prerequisites: [modern.id],
      checkpoints: [
        {
          id: 'task',
          title: 'Compare exposures',
          conceptId: legacySkill.id,
          complete: true,
        },
      ],
      resources: [{ kind: 'books' as const, value: 'book' }],
      reflection: 'Private',
    }
    await saveExpedition(db, expedition)
    const session = {
      ...stamp('session'),
      skillId: modern.id,
      conceptIds: [modern.id, legacySkill.id],
      date,
      status: 'Not started' as const,
      kind: 'session' as const,
      minutes: 25,
      expeditionId: expedition.id,
      notes: 'Private observation',
    }
    await saveSession(db, session)
    await saveSession(db, {
      ...session,
      ...stamp('historical'),
      arcId: arc.id,
      minutes: undefined,
    })
    expect(learningEvent(session)).not.toHaveProperty('notes')
    expect(await report(db)).toMatchObject({
      minutes: 25,
      studied: 2,
      sessions: 2,
      timed: 1,
      assessments: 2,
      expeditions: [{ done: 1, total: 1 }],
    })
    await removeSession(db, 'historical')
    await removeSession(db, prior.id)
    expect(await db.rows('learning').get(prior.id)).toEqual(prior)
    await saveEvidence(db, {
      ...stamp('print'),
      conceptIds: [legacySkill.id, modern.id],
      title: 'Contact sheet',
      description: '',
      kind: 'Project',
      date,
      resources: [{ kind: 'dsa', value: 'deleted-record' }],
    })
    const plan = {
      ...stamp('plan'),
      conceptId: modern.id,
      due: date,
      question: 'Why meter light?',
      answer: 'For exposure.',
      practice: true,
      dismissed: false,
    }
    await saveRevision(db, plan, {
      ...stamp('review'),
      conceptId: modern.id,
      date,
      difficulty: 'Further practice',
    })
    await saveRevision(db, {
      ...plan,
      ...stamp('same-concept'),
      dismissed: true,
    })
    expect(await db.rows('revisions').count()).toBe(1)
    expect(await demo.rows('skills').count()).toBe(0)
    const backup = await readBackup(
      await makeBackup(db, stamp('backup').created),
    )
    expect(backup.version).toBe(10)
    await restore(demo, backup, 'replace')
    expect(await demo.snapshot()).toEqual(await db.snapshot())
    expect(await report(demo)).toMatchObject({
      minutes: 25,
      evidence: 1,
      reviews: 1,
    })
  } finally {
    old.close()
    await db.delete()
    await demo.delete()
  }
})
