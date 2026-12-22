import { useState, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { WinterDB } from '../../core/database'
import { matchesSearch } from '../../core/search'
import type { Book } from './repository'
import { Editor } from './library-forms'
import {
  changeCollection,
  collectionNames,
  suggest,
  type Mode,
} from './collections'

type Props = {
  sessions: ReadonlyMap<string, unknown>
  db: WinterDB
  books: Book[]
  collection: string
  select: (name: string) => void
}
function Manager({
  db,
  books,
  collection,
  select,
  close,
}: Props & { close: () => void }) {
  const [initial] = useState(
    () =>
      new Set(
        books
          .filter((b) => b.collections?.includes(collection))
          .map((b) => b.id),
      ),
  )
  const [selected, setSelected] = useState(initial)
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(50)
  const [only, setOnly] = useState(false)
  const rows = books
    .filter(
      (b) =>
        (!only || selected.has(b.id)) &&
        matchesSearch(query, [b.title, b.author, b.isbn ?? '']),
    )
    .sort((a, b) => a.title.localeCompare(b.title))
  return (
    <Editor
      title={collection ? 'Manage collection' : 'New collection'}
      close={close}
      submit="Save collection"
      save={async (form) => {
        const label = String(form.get('name')).trim()
        if (collection && !selected.size && !form.has('confirm'))
          throw Error('Confirm removal or select a book.')
        await changeCollection(db, collection, label, initial, selected)
        select(selected.size ? label : '')
      }}
    >
      <label>
        Collection name
        <input name="name" required maxLength={80} defaultValue={collection} />
      </label>
      <input
        type="search"
        aria-label="Find books to include"
        placeholder="Title, author or ISBN"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setLimit(50)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault()
        }}
      />
      <label className="lib-checkbox">
        <input
          type="checkbox"
          checked={only}
          onChange={(e) => setOnly(e.target.checked)}
        />
        Only selected ({selected.size})
      </label>
      <div className="lib-members">
        {rows.slice(0, limit).map((b) => (
          <label key={b.id} className="lib-checkbox">
            <input
              type="checkbox"
              checked={selected.has(b.id)}
              onChange={(e) => {
                const next = new Set(selected)
                if (e.target.checked) next.add(b.id)
                else next.delete(b.id)
                setSelected(next)
              }}
            />
            <span>
              {b.title}
              <small>{[b.author, b.edition].filter(Boolean).join(' · ')}</small>
            </span>
          </label>
        ))}
        {!rows.length && <p>No matching books.</p>}
        {rows.length > limit && (
          <button
            type="button"
            className="lib-button"
            onClick={() => setLimit(limit + 50)}
          >
            Show more books
          </button>
        )}
      </div>
      {collection && selected.size > 0 && (
        <button
          type="button"
          className="lib-button"
          onClick={() => setSelected(new Set())}
        >
          Clear selection
        </button>
      )}
      {collection && !selected.size && (
        <label className="lib-checkbox">
          <input type="checkbox" name="confirm" />
          Remove this collection and keep all books
        </label>
      )}
    </Editor>
  )
}

export function Collections(props: Props) {
  const { books, collection, select } = props
  const names = useMemo(() => collectionNames(books), [books])
  const [editing, setEditing] = useState<string>()
  const [mode, setMode] = useState<Mode>('Personalized')
  const [offset, setOffset] = useState(0)
  const [params] = useSearchParams()
  const [expanded, setExpanded] = useState(params.has('picks'))
  const picks = useMemo(
    () =>
      expanded
        ? suggest(
            books,
            books.filter(
              (b) =>
                !props.sessions.has(b.id) &&
                (!collection || b.collections?.includes(collection)),
            ),
            mode,
          )
        : [],
    [books, collection, mode, expanded, props.sessions],
  )
  const start = offset < picks.length ? offset : 0
  if (!books.length) return null
  return (
    <section className="lib-collections">
      <div className="lib-collection-tools">
        <label>
          Collection
          <select
            value={collection}
            onChange={(e) => {
              select(e.target.value)
              setOffset(0)
            }}
          >
            <option value="">All collections</option>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {collection && (
          <button className="lib-button" onClick={() => setEditing(collection)}>
            Manage collection
          </button>
        )}
        <button className="lib-button" onClick={() => setEditing('')}>
          New collection
        </button>
      </div>
      {editing !== undefined && (
        <Manager
          {...props}
          collection={editing}
          close={() => setEditing(undefined)}
        />
      )}
      <details
        open={expanded}
        onToggle={(e) => setExpanded(e.currentTarget.open)}
      >
        <summary>What to read next</summary>
        <p>
          From {collection || 'your whole shelf'} · unread wishlist books only.
          Suggestions stay on this device. Ratings of 7/10 or higher guide
          personalized picks.
        </p>
        <div className="lib-collection-tools">
          {(['Personalized', 'Short reads', 'Explore'] as const).map((m) => (
            <button
              key={m}
              className="lib-button"
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m)
                setOffset(0)
              }}
            >
              {m}
            </button>
          ))}
        </div>
        {mode === 'Short reads' && (
          <p>Up to 200 pages, excluding unknown lengths.</p>
        )}
        {mode === 'Explore' && (
          <p>Try categories you haven’t finished a book in yet.</p>
        )}
        <div className="lib-picks">
          {picks.slice(start, start + 3).map(({ book, reasons }) => (
            <Link
              key={book.id}
              to={'/atlas/library/book/' + encodeURIComponent(book.id)}
            >
              <strong>{book.title}</strong>
              <small>{book.author}</small>
              {reasons.map((reason) => (
                <span key={reason}>{reason}</span>
              ))}
            </Link>
          ))}
        </div>
        {!picks.length && (
          <p>
            No eligible books. Try another collection or add a book to your
            wishlist.
          </p>
        )}
        {picks.length > 3 && (
          <button
            className="lib-button"
            onClick={() => setOffset(start + 3 >= picks.length ? 0 : start + 3)}
          >
            More suggestions
          </button>
        )}
      </details>
    </section>
  )
}
