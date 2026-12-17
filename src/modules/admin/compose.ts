import type { Row } from '../../core/database'

/**
 * Printable Life Admin documents. Composition is pure: it receives only the records chosen for a
 * print and decides per field what may appear. Storage locations, masked references, notes,
 * lessons and private entries are left out unless `includePrivate` is set. The emergency sheet goes
 * further: every field appears only if it was individually selected.
 */
export type Item = { title: string; meta?: string; lines: string[] }
export type Section = { heading: string; items: Item[] }
export type Doc = { title: string; subtitle?: string; note?: string; sections: Section[] }

const paragraphs = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean)
type Handbook = Row<'adminHandbook'>
type Template = Row<'adminTemplates'>
type Run = Row<'adminRuns'>
type Possession = Row<'adminPossessions'>
type Emergency = Row<'adminEmergency'>
type Audit = Row<'adminAudits'>

/** The Steward's Handbook: chosen procedures and checklist templates. */
export function composeHandbook(entries: Handbook[], templates: Template[], includePrivate: boolean): Doc {
  const shown = entries.filter((h) => includePrivate || !h.private)
  return {
    title: 'The Steward’s Handbook',
    note: 'Personal guidance, labelled by source. Personal experience is not an official requirement; check official sources where it matters.',
    sections: [
      { heading: 'Procedures and references', items: shown.map((h) => ({
        title: h.title,
        meta: [h.kind, h.basis, h.basis !== 'Personal experience' && h.source ? 'source: ' + h.source : '', h.verified ? 'last verified ' + h.verified : 'not verified'].filter(Boolean).join(' · '),
        lines: [...paragraphs(h.body), ...h.steps.map((s, i) => i + 1 + '. ' + s), ...h.links.map((l) => (l.label ? l.label + ': ' : '') + l.url)],
      })) },
      { heading: 'Checklists', items: templates.map((t) => ({ title: t.title, meta: t.kind, lines: [...paragraphs(t.purpose), ...t.sections.flatMap((s) => [...(s.title ? [s.title.toUpperCase()] : []), ...s.items.map((i) => '☐ ' + i.text + (i.materials.length ? ' (bring: ' + i.materials.join(', ') + ')' : ''))])] })) },
    ].filter((s) => s.items.length),
  }
}

const mark = { Open: '☐', Done: '☑', 'Not applicable': '–' } as const
/** A transition or checklist, with its state. Lessons and item notes are private. */
export function composeRun(r: Run, includePrivate: boolean): Doc {
  const items = r.sections.flatMap((s) => s.items)
  const done = items.filter((i) => i.state === 'Done').length, of = items.filter((i) => i.state !== 'Not applicable').length
  return {
    title: r.title,
    subtitle: [r.kind, r.status, r.target ? 'target ' + r.target : '', done + ' of ' + of + ' done'].filter(Boolean).join(' · '),
    note: r.purpose || undefined,
    sections: [
      ...r.sections.map((s) => ({ heading: s.title, items: s.items.map((i) => ({ title: mark[i.state] + ' ' + i.text, meta: [i.due ? 'by ' + i.due : '', i.done ? 'done ' + i.done : '', i.state === 'Not applicable' ? 'not applicable' : ''].filter(Boolean).join(' · '), lines: [...(i.explanation ? [i.explanation] : []), ...(i.materials.length ? ['Bring: ' + i.materials.join(', ')] : []), ...(includePrivate && i.note ? [i.note] : [])] })) })),
      ...(r.completion || (includePrivate && r.reflection) ? [{ heading: 'Afterwards', items: [{ title: '', lines: [...paragraphs(r.completion), ...(includePrivate ? paragraphs(r.reflection) : [])] }] }] : []),
    ],
  }
}

/** Household inventory. No values are printed (Atlas holds none); locations, serial endings and notes only when included. */
export function composeInventory(rows: Possession[], includePrivate: boolean): Doc {
  const categories = [...new Set(rows.map((r) => (r.category === 'Other' && r.customCategory) || r.category))].sort()
  return {
    title: 'Household inventory',
    note: includePrivate ? 'Includes locations, serial endings and notes.' : 'Locations, serial endings and notes are left out.',
    sections: categories.map((c) => ({
      heading: c,
      items: rows.filter((r) => ((r.category === 'Other' && r.customCategory) || r.category) === c).map((r) => ({
        title: r.name,
        meta: [r.brand, r.model, r.acquired ? 'acquired ' + r.acquired : '', r.acquisition !== 'Purchased' ? r.acquisition.toLowerCase() : '', r.status, r.condition].filter(Boolean).join(' · '),
        lines: includePrivate ? [r.location && 'Kept: ' + r.location, r.mask && 'Serial ends ' + r.mask, ...paragraphs(r.notes)].filter(Boolean) as string[] : [],
      })),
    })),
  }
}

/** Fields of an emergency card that can be printed, each selected on its own. */
export const emergencyFields = (e: Emergency) => [
  { key: 't:' + e.id, label: e.title + ' · title' },
  ...(e.body ? [{ key: 'b:' + e.id, label: e.title + ' · details' }] : []),
  ...(e.people.length ? [{ key: 'p:' + e.id, label: e.title + ' · contact names' }] : []),
  ...(e.documentIds.length ? [{ key: 'd:' + e.id, label: e.title + ' · document locations' }] : []),
]
/** Only non-sensitive titles and details start selected. Names and document locations always need a tick. */
export const emergencyDefaults = (rows: Emergency[]) => rows.filter((e) => !e.sensitive).flatMap((e) => ['t:' + e.id, ...(e.body ? ['b:' + e.id] : [])])
export function composeEmergency(rows: Emergency[], chosen: Set<string>, names: Map<string, string>, docs: Map<string, { name: string; location: string }>): Doc {
  const kinds = [...new Set(rows.map((r) => r.kind))]
  return {
    title: 'Emergency reference sheet',
    note: 'Practical references only. This sheet holds no passwords, codes or full numbers. Atlas lives in one browser and may be unavailable if that device is lost.',
    sections: kinds.map((k) => ({
      heading: k,
      items: rows.filter((r) => r.kind === k && [...chosen].some((c) => c.endsWith(':' + r.id))).map((r) => ({
        title: chosen.has('t:' + r.id) ? r.title : r.kind,
        lines: [
          ...(chosen.has('b:' + r.id) ? paragraphs(r.body) : []),
          ...(chosen.has('p:' + r.id) ? ['Contacts: ' + r.people.map((p) => names.get(p)).filter(Boolean).join(', ')] : []),
          ...(chosen.has('d:' + r.id) ? r.documentIds.flatMap((d) => { const x = docs.get(d); return x ? [x.name + (x.location ? ': ' + x.location : '')] : [] }) : []),
        ],
      })),
    })).filter((s) => s.items.length),
  }
}

export function composeAudit(a: Audit, includePrivate: boolean): Doc {
  return {
    title: a.title,
    subtitle: [a.status, a.started && 'started ' + a.started, a.completed && 'completed ' + a.completed].filter(Boolean).join(' · '),
    note: 'A review, not a score.',
    sections: [
      ...a.sections.map((s) => ({ heading: s.title, items: s.items.length ? s.items.map((i) => ({ title: i.label, meta: i.outcome, lines: includePrivate && i.note ? [i.note] : [] })) : [{ title: s.confirmedNone ? 'Confirmed: nothing to review' : 'Nothing recorded', lines: [] }] })),
      ...(a.goals.length ? [{ heading: 'Goals', items: a.goals.map((g) => ({ title: (g.done ? '☑ ' : '☐ ') + g.text, lines: [] })) }] : []),
      ...(includePrivate && a.reflection ? [{ heading: 'Reflection', items: [{ title: '', lines: paragraphs(a.reflection) }] }] : []),
    ],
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
