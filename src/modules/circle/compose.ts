import type { Row } from '../../core/database'
import type { Resolved } from './repository'

/**
 * Printable keepsakes. Composition is pure: it receives only the records the owner selected and
 * decides per field what an audience may see. Private notes, reflections and private records are
 * left out unless `includePrivate` is set. Sealed letters contribute neither title nor contents.
 */
export type Item = { title: string; meta?: string; lines: string[]; photo?: string }
export type Section = { heading: string; items: Item[] }
export type Doc = { title: string; subtitle?: string; note?: string; sections: Section[] }

type Person = Row<'circlePeople'>
type Heritage = Row<'circleHeritage'>
type Gratitude = Row<'circleGratitude'>
type Moment = Row<'circleMoments'>
const paragraphs = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean)
export const display = (p: Pick<Person, 'displayName' | 'preferredName'>) => p.preferredName || p.displayName
const names = (ids: string[], people: Map<string, Person>, includePrivate: boolean) =>
  ids.flatMap((id) => { const p = people.get(id); return p && (includePrivate || p.visibility === 'Normal') ? [display(p)] : [] }).join(', ')

export type StoryEntry =
  | { kind: 'ref'; ref: Resolved; note: string }
  | { kind: 'moment'; row: Moment }
  | { kind: 'gratitude'; row: Gratitude }
  | { kind: 'heritage'; row: Heritage }
  | { kind: 'other'; title: string; date: string; label: string }

function entryItem(e: StoryEntry, people: Map<string, Person>, includePrivate: boolean): Item | null {
  if (e.kind === 'ref') {
    if (e.ref.sealed) return null
    return { title: e.ref.label, meta: [e.ref.date, e.ref.table === 'memories' ? '' : refKindLabel(e.ref.table)].filter(Boolean).join(' · '), lines: e.note ? [e.note] : [], photo: e.ref.photo }
  }
  if (e.kind === 'moment') {
    const m = e.row
    const show = includePrivate || !m.private
    return { title: m.title, meta: [m.start, m.kind].filter(Boolean).join(' · '), lines: show ? [...paragraphs(m.body), ...(m.lesson ? ['What I learned: ' + m.lesson] : []), ...m.quotes.map((q) => (q.kind === 'Recorded quotation' ? '“' + q.text + '”' : 'In my words, remembered: ' + q.text))] : [] }
  }
  if (e.kind === 'gratitude') {
    const g = e.row
    return { title: g.title, meta: [g.date, names(g.people, people, includePrivate)].filter(Boolean).join(' · '), lines: [...paragraphs(g.what), ...paragraphs(g.why), ...(includePrivate ? paragraphs(g.reflection) : [])] }
  }
  if (e.kind === 'heritage') return heritageItem(e.row, people, includePrivate)
  return { title: e.title, meta: [e.date, e.label].filter(Boolean).join(' · '), lines: [] }
}
const refKindLabel = (t: string) => ({ journeys: 'Journey', places: 'Place', lifeEntries: 'Life in Chapters', calendarEvents: 'Occasion', dreams: 'Before 30', creativeProjects: 'Creation', hobbies: 'Hobby', envelopes: 'Letter', brainEntries: 'Lesson', arcs: 'Arc', pressEditions: 'Newspaper', careerJournal: 'Career', careerExperiences: 'Career', careerAchievements: 'Career', moneyTransactions: 'Transaction', photoCollections: 'Album' } as Record<string, string>)[t] ?? ''

/** A shared-memory book for one person from explicitly selected entries. */
export function composeStory(person: Person, entries: StoryEntry[], people: Map<string, Person>, includePrivate: boolean): Doc {
  const items = entries.flatMap((e) => { const it = entryItem(e, people, includePrivate); return it ? [it] : [] })
  return {
    title: 'Our Story',
    subtitle: display(person) + (person.deceased ? ' · in loving memory' : ''),
    note: [person.metHow && 'How we met: ' + person.metHow, includePrivate && person.notes ? person.notes : ''].filter(Boolean).join('\n') || undefined,
    sections: [{ heading: '', items }],
  }
}
export function composePostcard(person: Person, entry: StoryEntry, people: Map<string, Person>): Doc {
  const it = entryItem(entry, people, false)
  return { title: it?.title ?? 'A shared memory', subtitle: 'With ' + display(person), sections: it ? [{ heading: '', items: [{ ...it, title: '' }] }] : [] }
}

function heritageItem(h: Heritage, people: Map<string, Person>, includePrivate: boolean): Item {
  const teller = h.storyteller ? people.get(h.storyteller) : undefined
  const by = teller && (includePrivate || teller.visibility === 'Normal') ? display(teller) : h.storytellerName
  return {
    title: h.title,
    meta: [h.kind, h.when || h.era, h.place, h.language, h.reliability].filter(Boolean).join(' · '),
    lines: [
      ...paragraphs(h.body),
      ...(h.ingredients.length ? ['Ingredients: ' + h.ingredients.join(', ')] : []),
      ...paragraphs(h.method),
      ...(by || h.recorded ? ['Told by ' + [by, h.recorded && 'recorded ' + h.recorded].filter(Boolean).join(', ')] : []),
      ...(h.source ? ['Source: ' + h.source] : []),
    ],
  }
}
export function composeHeritage(rows: Heritage[], people: Map<string, Person>, includePrivate: boolean, photos: Map<string, string>): Doc {
  const kinds = [...new Set(rows.map((r) => r.kind))]
  return {
    title: 'The Family Heritage Book',
    note: 'Remembered stories, documented facts and uncertain accounts are labelled as such.',
    sections: kinds.map((k) => ({ heading: k, items: rows.filter((r) => r.kind === k && (includePrivate || !r.private)).map((r) => ({ ...heritageItem(r, people, includePrivate), photo: photos.get(r.id) })) })).filter((s) => s.items.length),
  }
}
export function composeGratitude(rows: Gratitude[], people: Map<string, Person>, includePrivate: boolean, photos: Map<string, string>): Doc {
  return { title: 'The Gratitude Book', sections: [{ heading: '', items: rows.map((g) => ({ ...entryItem({ kind: 'gratitude', row: g }, people, includePrivate)!, photo: photos.get(g.id) })) }] }
}
type Tier = { generation: number; people: Person[] }
type Edge = Row<'circleBonds'>
/** Family tree print. Private people and birth years are omitted unless included; notes never appear. */
export function composeTree(focus: Person, tiers: Tier[], edges: Edge[], includePrivate: boolean, generationName: (g: number) => string): Doc {
  const visible = (p: Person) => includePrivate || p.visibility === 'Normal'
  const omitted = tiers.flatMap((t) => t.people).filter((p) => !visible(p)).length
  return {
    title: 'Family Tree',
    subtitle: 'Centred on ' + (visible(focus) ? display(focus) : 'a private person'),
    note: omitted ? omitted + ' private ' + (omitted === 1 ? 'person is' : 'people are') + ' not shown.' : undefined,
    sections: tiers.map((t) => ({
      heading: generationName(t.generation),
      items: t.people.filter(visible).map((p) => {
        const rel = edges.filter((e) => (e.from === p.id || e.to === p.id) && e.certainty !== 'Documented')
        return { title: p.displayName, meta: [p.preferredName, includePrivate && p.birthYear ? 'b. ' + p.birthYear : '', p.deceased ? 'in memory' + (p.died ? ' · ' + p.died : '') : '', rel.length ? 'uncertain link' : ''].filter(Boolean).join(' · '), lines: [] }
      }),
    })).filter((s) => s.items.length),
  }
}

export function toMarkdown(d: Doc) {
  return [
    '# ' + d.title, d.subtitle ? '_' + d.subtitle + '_' : '', d.note ?? '',
    ...d.sections.flatMap((s) => [s.heading ? '## ' + s.heading : '', ...s.items.flatMap((i) => [(i.title || i.meta) ? '### ' + [i.title, i.meta].filter(Boolean).join(' · ') : '', ...i.lines.map((l) => (i.lines.length > 1 ? '- ' + l : l)), ''])]),
  ].filter((x, i, all) => x !== '' || all[i - 1] !== '').join('\n')
}
export function toText(d: Doc) {
  return [d.title.toUpperCase(), d.subtitle ?? '', d.note ?? '', '', ...d.sections.flatMap((s) => [s.heading ? s.heading.toUpperCase() : '', ...s.items.flatMap((i) => [[i.title, i.meta].filter(Boolean).join(' — '), ...i.lines.map((l) => '  ' + l), ''])])].join('\n')
}
