import { useState, useRef, useEffect } from 'react'
import { z } from 'zod'

const strings = z.array(z.string()).optional()
const result = z.object({
  title: z.string().min(1),
  author_name: strings,
  cover_i: z.number().int().positive().optional(),
  first_publish_year: z.number().optional(),
  number_of_pages_median: z.number().positive().optional(),
})
const edition = z.object({
  title: z.string().optional(),
  publishers: strings,
  publish_date: z.string().optional(),
  number_of_pages: z.number().int().positive().optional(),
  covers: z.array(z.number()).optional(),
})
export type Draft = {
  title: string
  author: string
  edition: string
  isbn: string
  total: string
  cover?: number
}
export function isbnOf(input: string) {
  const s = input
    .replace(/^isbn(?:-1[03])?:?\s*/i, '')
    .replace(/[\s-]/g, '')
    .toUpperCase()
  if (!/^\d{9}[\dX]$|^97[89]\d{10}$/.test(s)) return ''
  const ten = s.length === 10
  return [...s].reduce(
    (sum, c, i) =>
      sum + (c === 'X' ? 10 : Number(c)) * (ten ? 10 - i : i % 2 ? 3 : 1),
    0,
  ) % (ten ? 11 : 10)
    ? ''
    : s
}
const options = (signal: AbortSignal): RequestInit => ({
  signal,
  credentials: 'omit',
  referrerPolicy: 'no-referrer',
})
export async function lookup(q: string, signal: AbortSignal) {
  const isbn = isbnOf(q)
  if (!isbn && (/^isbn\b/i.test(q) || /^[0-9 -]{8,}[0-9X]$/i.test(q)))
    throw Error('Check the ISBN digits or search by title.')
  const params = new URLSearchParams({
    ...(isbn ? { isbn } : { title: q }),
    fields:
      'title,author_name,cover_i,first_publish_year,number_of_pages_median',
    limit: '6',
  })
  const response = await fetch(
    'https://openlibrary.org/search.json?' + params,
    options(signal),
  )
  if (!response.ok)
    throw Error(
      'Open Library is unavailable. Try again or enter details below.',
    )
  const { docs } = z
    .object({ docs: z.array(z.unknown()) })
    .parse(await response.json())
  const matches: Draft[] = docs.flatMap((raw) => {
    const parsed = result.safeParse(raw)
    if (!parsed.success) return []
    const d = parsed.data
    return [
      {
        title: d.title.slice(0, 400),
        author: d.author_name?.join(', ') ?? '',
        edition: '',
        isbn,
        total: d.number_of_pages_median
          ? String(Math.round(d.number_of_pages_median))
          : '',
        cover: d.cover_i,
      },
    ]
  })
  if (!isbn) return matches
  const response2 = await fetch(
    'https://openlibrary.org/isbn/' + isbn + '.json',
    options(signal),
  )
  if (response2.status === 404) return []
  if (!response2.ok)
    throw Error(
      'Could not load that edition. Try again or enter details below.',
    )
  const e = edition.parse(await response2.json())
  const title = e.title || matches[0]?.title
  return title
    ? [
        {
          title: title.slice(0, 400),
          author: matches[0]?.author ?? '',
          isbn,
          edition: [e.publishers?.[0], e.publish_date]
            .filter(Boolean)
            .join(', '),
          total: String(e.number_of_pages ?? ''),
          cover: e.covers?.find((id) => id > 0),
        },
      ]
    : []
}
export function Lookup({
  choose,
  convert,
}: {
  choose: (d: Draft, image?: string) => void
  convert: (file: File) => Promise<string>
}) {
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<Draft[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function run(row?: Draft) {
    const controller = new AbortController()
    request.current = controller
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(10000),
    ])
    setBusy(true)
    setMessage('')
    try {
      if (!row) {
        setRows([])
        const found = await lookup(query.trim(), signal)
        setRows(found)
        if (!found.length)
          setMessage('No matches. Try another title or enter details below.')
      } else {
        let image
        if (row.cover)
          try {
            const res = await fetch(
              'https://covers.openlibrary.org/b/id/' +
                row.cover +
                '-M.jpg?default=false',
              options(signal),
            )
            if (!res.ok) throw Error()
            const blob = await res.blob()
            if (blob.size > 5000000 || !blob.type.startsWith('image/'))
              throw Error()
            image = await convert(
              new File([blob], 'cover.jpg', { type: blob.type }),
            )
          } catch {
            setMessage('Cover unavailable. You can upload your own.')
          }
        if (!controller.signal.aborted) {
          choose(row, image)
          setRows([])
          if (!row.cover || image)
            setMessage('Review the details below before saving.')
        }
      }
    } catch (error) {
      setMessage(
        error instanceof Error && error.message.startsWith('Check the ISBN')
          ? error.message
          : 'Lookup unavailable. Try again or enter details below.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="lib-lookup">
      <small>
        Search sends your query to Open Library. Selecting a result replaces the
        book details below and requests its cover. Title results use estimated
        page counts.
      </small>
      <div>
        <input
          aria-label="Book lookup"
          placeholder="Title or ISBN"
          maxLength={250}
          disabled={busy}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setRows([])
            setMessage('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (query.trim()) void run()
            }
          }}
        />
        <button
          type="button"
          className="lib-button"
          disabled={busy || !query.trim()}
          onClick={() => void run()}
        >
          Search
        </button>
      </div>
      {rows.map((r, i) => (
        <button
          type="button"
          key={i}
          disabled={busy}
          onClick={() => void run(r)}
        >
          <strong>{r.title}</strong>
          <small>
            {[r.author, r.edition, r.total && r.total + ' pages']
              .filter(Boolean)
              .join(' · ')}
          </small>
        </button>
      ))}
      <small role="status">{busy ? 'Looking up…' : message}</small>
    </section>
  )
}
