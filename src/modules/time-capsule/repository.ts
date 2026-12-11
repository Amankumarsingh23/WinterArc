import { schemas, type Row, type WinterDB } from '../../core/database'
import { envelope, delivery, type Envelope } from '../../core/envelope'
import { localDay } from '../../core/dates'
import { stampRow } from '../../core/identity'
import { pictureKey, type Picture } from '../../core/attachment-record'

export type Letter = Row<'letters'>
export type Box = Row<'capsuleBoxes'>
export const attachmentId = (id: string) => pictureKey('letter', id)
const tables = ['letters', 'envelopes', 'pictures', 'arcs'] as const
export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone
export const todayIn = (value?: string, now = new Date()) =>
  localDay(value ?? zone(), now)

async function write(db: WinterDB, row: Letter) {
  const parsed = schemas.letters.parse(row)
  await db.rows('letters').put(parsed)
  await db.envelopes.put(envelope(parsed))
  return parsed
}

export async function saveDraft(
  db: WinterDB,
  row: Letter,
  expected?: string,
  picture?: Picture,
  remove = false,
  sealDate?: string,
) {
  return db.transaction('rw', [...tables], async () => {
    const latest = await db.rows('letters').get(row.id)
    if (latest?.sealed || latest?.updated !== expected)
      throw Error(
        'This draft changed in another tab. Open it again to continue.',
      )
    if (row.arcId && !(await db.rows('arcs').get(row.arcId)))
      throw Error('The selected arc is unavailable.')
    if (picture && picture.id !== attachmentId(row.id))
      throw Error('The photograph belongs to a different letter.')
    if (
      sealDate &&
      (!row.title.trim() ||
        !row.body.trim() ||
        (!row.opening && !row.condition) ||
        (row.opening && row.opening <= sealDate))
    ) {
      throw Error(
        'Enter a title and letter, then choose a future date or an opening condition.',
      )
    }
    const updated = await write(db, {
      ...row,
      ...stampRow(row.id, latest?.created ?? row.created),
      attachment: Boolean(picture || (latest?.attachment && !remove)),
      sealed: sealDate ? new Date().toISOString() : undefined,
      opened: undefined,
    })
    if (picture) await db.pictures.put(picture)
    else if (remove) await db.pictures.delete(attachmentId(row.id))
    return updated
  })
}

export async function changeLetter(
  db: WinterDB,
  original: Letter,
  action: 'open' | 'reflect' | 'delete' | 'cancel' | 'archive',
  options: {
    today?: string
    conditionConfirmed?: boolean
    reflection?: string
  } = {},
) {
  return db.transaction('rw', [...tables], async () => {
    const row = await db.rows('letters').get(original.id)
    if (!row || row.updated !== original.updated)
      throw Error(
        'This letter changed in another tab. Open it again to continue.',
      )
    if (action === 'delete') {
      await db.rows('letters').delete(row.id)
      await db.pictures.delete(attachmentId(row.id))
      await db.envelopes.delete(row.id)
      return
    }
    if (action === 'open') {
      if (
        delivery(row, options.today ?? todayIn()) !== 'Ready to open' ||
        (row.condition && !options.conditionConfirmed)
      )
        throw Error(
          'The letter is not ready, or its condition still needs confirmation.',
        )
      row.opened = new Date().toISOString()
    }
    if (action === 'reflect') {
      if (!row.opened)
        throw Error('Open the letter before adding a reflection.')
      row.reflection = options.reflection
    }
    if (action === 'cancel') {
      if (!row.sealed || row.opened)
        throw Error('Only unopened sealed letters can return to drafts.')
      row.sealed = undefined
      row.archived = undefined
    }
    if (action === 'archive') row.archived = !row.archived
    return write(db, { ...row, ...stampRow(row.id, row.created) })
  })
}

export async function replyDraft(db: WinterDB, parent: Letter, id: string) {
  const latest = await db.rows('letters').get(parent.id)
  if (!latest?.opened) throw Error('Open this letter before replying.')
  const draft: Letter = {
    ...stampRow(id),
    title: ('Re: ' + latest.title).slice(0, 160),
    body: '',
    occasion: '',
    color: latest.color,
    stationery: latest.stationery,
    attachment: false,
    arcId: latest.arcId,
    replyTo: latest.id,
    conversation: latest.conversation ?? latest.id,
  }
  return saveDraft(db, draft)
}

export type Filter = {
  state?: string
  search?: string
  type?: string
  arc?: string
  written?: string
  intended?: string
  opened?: string
  tag?: string
}
export const pageSize = 18
export async function archive(db: WinterDB, filter: Filter, page = 0) {
  const term = filter.search?.toLowerCase()
  const collection = filter.state
    ? db.envelopes
        .where('[state+updated]')
        .between([filter.state, ''], [filter.state, '\uffff'], true, true)
    : db.envelopes.orderBy('updated')
  const matches = (row: Envelope) =>
    (!filter.type || row.type === filter.type) &&
    (!filter.arc ||
      (filter.arc === 'lifetime' ? !row.arcId : row.arcId === filter.arc)) &&
    (!filter.written || row.created.startsWith(filter.written)) &&
    (!filter.intended || Boolean(row.opening?.startsWith(filter.intended))) &&
    (!filter.opened || Boolean(row.opened?.startsWith(filter.opened))) &&
    (!filter.tag ||
      Boolean(
        row.tags?.some(
          (tag) => tag.toLowerCase() === filter.tag?.toLowerCase(),
        ),
      ))
  if (!term)
    return collection
      .reverse()
      .filter(matches)
      .offset(page * pageSize)
      .limit(pageSize + 1)
      .toArray()
  // Only explicitly opened letters are read for full-text matching.
  const rows: Envelope[] = []
  let matched = 0
  let offset = 0
  while (rows.length <= pageSize) {
    const part = await collection
      .clone()
      .reverse()
      .filter(matches)
      .offset(offset)
      .limit(48)
      .toArray()
    for (const row of part) {
      const safe = [row.title, row.type, ...(row.tags ?? [])].some((value) =>
        value.toLowerCase().includes(term),
      )
      const full =
        !safe &&
        row.opened &&
        (await db.rows('letters').get(row.id))?.body
          .toLowerCase()
          .includes(term)
      if ((safe || full) && matched++ >= page * pageSize) rows.push(row)
      if (rows.length > pageSize) break
    }
    if (part.length < 48) break
    offset += part.length
  }
  return rows
}

export function shelf(db: WinterDB, state: Envelope['state'], count = 6) {
  return db.envelopes
    .where('[state+updated]')
    .between([state, ''], [state, '\uffff'], true, true)
    .reverse()
    .limit(count)
    .toArray()
}

export function dueShelf(
  db: WinterDB,
  today: string,
  future = false,
  page?: number,
) {
  return db.envelopes
    .where('[state+eligibility]')
    .between(
      ['Sealed', future ? today : ''],
      ['Sealed', future ? '\uffff' : today],
      !future,
      true,
    )
    .offset((page ?? 0) * pageSize)
    .limit(page === undefined ? 6 : pageSize + 1)
    .toArray()
}

export async function changeBox(
  db: WinterDB,
  original: Box,
  action: 'seal' | 'open',
  today: string,
  confirmed = false,
) {
  await db.transaction('rw', db.rows('capsuleBoxes'), async () => {
    const row = await db.rows('capsuleBoxes').get(original.id)
    if (!row || row.updated !== original.updated || row.opened)
      throw Error('Refresh this box before continuing.')
    if (
      action === 'seal' &&
      ((!row.opening && !row.condition) ||
        row.sealed ||
        (row.opening && row.opening <= today))
    )
      throw Error('Choose a future date or a condition before sealing.')
    if (
      action === 'open' &&
      (delivery(row, today) !== 'Ready to open' ||
        (row.condition && !confirmed))
    )
      throw Error('Confirm that this box is ready to open.')
    const time = new Date().toISOString()
    await db.rows('capsuleBoxes').put(
      schemas.capsuleBoxes.parse({
        ...row,
        ...stampRow(row.id, row.created),
        ...(action === 'seal' ? { sealed: time } : { opened: time }),
      }),
    )
  })
}
