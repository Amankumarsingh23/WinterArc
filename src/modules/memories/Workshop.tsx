import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useSearchParams } from 'react-router-dom'
import type { Zippable } from 'fflate'
import { download, zipFiles } from '../../core/backup'
import { distance } from '../../core/dates'
import { exportCollage } from '../winter-arc/pictures'
import { attachmentKey, gallery, type Photo } from './repository'
import {
  Form,
  Grid,
  Header,
  Image,
  memoryRoot as root,
  value,
  type MemoryContext,
} from './ui'

const megabytes = (bytes: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(
    bytes / 1_000_000,
  ) + ' MB'
function Storage({ db, lastBackup }: MemoryContext) {
  const [notice, setNotice] = useState('')
  const [estimate, setEstimate] = useState<StorageEstimate>()
  const [checked, setChecked] = useState(false)
  const [retained, setRetained] = useState<boolean>()
  const [scanning, setScanning] = useState(false)
  const [exact, setExact] = useState<{
    image: number
    thumbnail: number
    missing: number
  }>()
  const totals = useLiveQuery(async () => {
    let count = 0
    let bytes = 0
    await db.rows('memories').each((row) => {
      count++
      bytes += row.bytes
    })
    const storage = navigator.storage
    return {
      count,
      bytes,
      estimate: await storage?.estimate?.().catch(() => undefined),
      persistent: await storage?.persisted?.().catch(() => undefined),
    }
  }, [db])
  async function scan() {
    setScanning(true)
    setNotice('')
    try {
      let image = 0,
        thumbnail = 0,
        missing = 0,
        offset = 0
      for (;;) {
        const keys = await db
          .rows('memories')
          .orderBy('id')
          .offset(offset)
          .limit(32)
          .primaryKeys()
        if (!keys.length) break
        const batch = await db.pictures.bulkGet(keys.map(attachmentKey))
        for (const row of batch) {
          if (row) {
            image += row.image.size
            thumbnail += row.thumbnail.size
          } else missing++
        }
        offset += keys.length
      }
      setExact({ image, thumbnail, missing })
      setEstimate(await navigator.storage?.estimate?.().catch(() => undefined))
      setChecked(true)
    } catch {
      setNotice('Could not scan storage. No records were changed.')
    } finally {
      setScanning(false)
    }
  }
  const reported = checked ? estimate : totals?.estimate
  return (
    <>
      <Header title="Storage management">
        <Link className="ml-primary" to="/settings">
          Workspace backup settings
        </Link>
      </Header>
      <dl className="ml-stats">
        <div>
          <dt>Stored photographs</dt>
          <dd>{totals?.count ?? 'Checking…'}</dd>
        </div>
        <div>
          <dt>Photo storage total</dt>
          <dd>{totals ? megabytes(totals.bytes) : 'Checking…'}</dd>
        </div>
        <div>
          <dt>Stored image bytes</dt>
          <dd>{exact ? megabytes(exact.image) : 'Scan for breakdown'}</dd>
        </div>
        <div>
          <dt>Thumbnail bytes</dt>
          <dd>{exact ? megabytes(exact.thumbnail) : 'Scan for breakdown'}</dd>
        </div>
        <div>
          <dt>Browser origin usage</dt>
          <dd>
            {reported?.usage !== undefined
              ? megabytes(reported.usage)
              : 'Estimate unavailable'}
          </dd>
        </div>
        <div>
          <dt>Browser origin quota</dt>
          <dd>
            {reported?.quota !== undefined
              ? megabytes(reported.quota)
              : 'Estimate unavailable'}
          </dd>
        </div>
        <div>
          <dt>Last complete workspace backup</dt>
          <dd>
            {lastBackup
              ? new Date(lastBackup).toLocaleString()
              : 'No recorded export'}
          </dd>
        </div>
        <div>
          <dt>Persistent storage</dt>
          <dd>
            {(retained ?? totals?.persistent) === undefined
              ? 'Status unavailable'
              : (retained ?? totals?.persistent)
                ? 'Granted'
                : 'Not granted'}
          </dd>
        </div>
      </dl>
      <div className="ml-actions">
        <button
          disabled={scanning}
          onClick={() => {
            void scan()
          }}
        >
          {scanning ? 'Scanning…' : 'Scan photo storage'}
        </button>
        <button
          onClick={async () => {
            try {
              if (!navigator.storage?.persist) {
                setNotice('This browser does not offer a persistence request.')
                return
              }
              const result = await navigator.storage.persist()
              setRetained(result)
              setNotice(
                result
                  ? 'The browser granted persistence. Keep independent backups.'
                  : 'The browser did not grant persistence. Keep independent backups.',
              )
            } catch {
              setNotice('The browser could not request persistence.')
            }
          }}
        >
          Request persistent storage
        </button>
        <Link to={root + '/exports'}>Portable photo export</Link>
      </div>
      {exact && exact.missing > 0 && (
        <p role="alert">
          {exact.missing} photograph records are missing an attachment.
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <p>
        Browser storage can be lost through site-data clearing, profile loss, or
        eviction. Anyone with access to this browser profile may be able to read
        these photographs. Atlas does not encrypt them separately.
      </p>
      <p>
        Complete workspace archives are assembled in memory and include Time
        Capsule attachments. Large workspaces may need more memory than this
        browser can provide. Portable photo exports are bounded collections for
        sharing and are not restorable workspace backups. A storage scan only
        reads Memory Lane attachment keys.
      </p>
    </>
  )
}

function Compare({ db }: MemoryContext) {
  const [left, setLeft] = useState('')
  const [right, setRight] = useState('')
  const [notes, setNotes] = useState('')
  const [privateText, include] = useState(false)
  const photos = useLiveQuery(
    () => db.rows('memories').orderBy('date').reverse().toArray(),
    [db],
    [],
  )
  const first = photos.find((row) => row.id === left)
  const second = photos.find((row) => row.id === right)
  return (
    <article className={privateText ? 'ml-share-text' : ''}>
      <Header title="Then & Now">
        <button disabled={!first || !second} onClick={() => window.print()}>
          Print comparison
        </button>
      </Header>
      <div className="ml-fields ml-no-print">
        <label>
          Then
          <select
            value={left}
            onChange={(event) => setLeft(event.target.value)}
          >
            <option value="">Choose a photograph</option>
            {photos.map((row) => (
              <option key={row.id} value={row.id}>
                {row.date} · {row.caption || 'Photograph'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Now
          <select
            value={right}
            onChange={(event) => setRight(event.target.value)}
          >
            <option value="">Choose a photograph</option>
            {photos.map((row) => (
              <option key={row.id} value={row.id}>
                {row.date} · {row.caption || 'Photograph'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reflection
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
        <label className="ml-check">
          <input
            type="checkbox"
            checked={privateText}
            onChange={(event) => include(event.target.checked)}
          />
          Include private text when printing
        </label>
      </div>
      {first && second && (
        <>
          <p>
            {Math.abs(distance(first.date, second.date)).toLocaleString()} days
            between photographs
          </p>
          <div className="ml-paired">
            {[first, second].map((row, index) => (
              <figure key={index}>
                <Image db={db} photo={row} full />
                <figcaption>
                  {row.date}
                  <span className="ml-private"> · {row.caption}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          {notes && <p className="ml-prose ml-private">{notes}</p>}
        </>
      )}
    </article>
  )
}

async function portable(
  db: MemoryContext['db'],
  rows: Photo[],
  privateText: boolean,
) {
  const files: Zippable = {}
  const metadata = []
  let size = 0
  for (const [index, row] of rows.entries()) {
    const picture = await db.pictures.get(attachmentKey(row.id))
    if (!picture) throw Error('A photograph is missing its image.')
    size += picture.image.size
    if (size > 30_000_000)
      throw Error('Portable export exceeds 30 MB. Select a smaller collection.')
    const name = 'photograph-' + String(index + 1).padStart(2, '0') + '.jpg'
    files[name] = [
      new Uint8Array(await picture.image.arrayBuffer()),
      { level: 0 },
    ]
    metadata.push(
      privateText
        ? {
            name,
            date: row.date,
            caption: row.caption,
            description: row.description,
            location: row.location,
          }
        : { name, date: row.date },
    )
  }
  files['photographs.json'] = new TextEncoder().encode(
    JSON.stringify(metadata, null, 2),
  )
  download(await zipFiles(files), 'memory-lane-photographs.zip')
}

function Exports({ db, today }: MemoryContext) {
  const [params] = useSearchParams()
  const [mode, setMode] = useState(params.has('collection') ? 'album' : 'month')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [year, setYear] = useState(today.slice(0, 4))
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [collection, setCollection] = useState(params.get('collection') ?? '')
  const [selected, setSelected] = useState<string[]>([])
  const [privateText, include] = useState(false)
  const [dates, setDates] = useState(true)
  const [title, setTitle] = useState('Memory Lane contact sheet')
  const [tone, setTone] = useState('paper')
  const [layout, setLayout] = useState('sheet')
  const albums = useLiveQuery(
    () => db.rows('photoCollections').where('kind').equals('album').toArray(),
    [db],
    [],
  )
  const rangeStart =
    mode === 'month'
      ? month + '-01'
      : mode === 'year'
        ? year + '-01-01'
        : mode === 'range'
          ? from
          : ''
  const rangeEnd =
    mode === 'month'
      ? month + '-31'
      : mode === 'year'
        ? year + '-12-31'
        : mode === 'range'
          ? to
          : ''
  const data = useLiveQuery(async () => {
    const within = (date: string) =>
      (!rangeStart || date >= rangeStart) && (!rangeEnd || date <= rangeEnd)
    const photos = db.rows('memories')
    const ids = albums.find((row) => row.id === collection)?.photos ?? []
    const rows =
      mode === 'album'
        ? (await photos.bulkGet(ids.slice(0, 121))).filter(
            (row): row is Photo => Boolean(row),
          )
        : await gallery(
            db,
            { from: rangeStart || undefined, to: rangeEnd || undefined },
            121,
          )
    const days = new Set<string>()
    let photographed = 0
    let favorites = 0
    const collectionCount =
      mode === 'year'
        ? (await db.rows('photoCollections').toArray()).filter((row) =>
            within(row.created.slice(0, 10)),
          )
        : []
    if (mode === 'year') {
      await photos
        .where('date')
        .between(rangeStart, rangeEnd, true, true)
        .each((row) => {
          days.add(row.date)
          photographed++
          if (row.favorite) favorites++
        })
    }
    return { rows, photographed, days: days.size, favorites, collectionCount }
  }, [db, mode, rangeStart, rangeEnd, collection, albums])
  const candidates = data?.rows ?? []
  const chosen = candidates.filter((row) => selected.includes(row.id))
  const reset = () => setSelected([])
  return (
    <>
      <Header title="Memory exports" />
      <div className="ml-fields ml-no-print">
        <label>
          View
          <select
            value={mode}
            onChange={(event) => {
              setMode(event.target.value)
              reset()
            }}
          >
            <option value="month">Monthly contact sheet</option>
            <option value="year">Memory Wrapped</option>
            <option value="range">Custom date range</option>
            <option value="album">Album contact sheet</option>
          </select>
        </label>
        {mode === 'month' && (
          <label>
            Month
            <input
              type="month"
              value={month}
              onChange={(event) => {
                if (event.target.value) setMonth(event.target.value)
                reset()
              }}
            />
          </label>
        )}
        {mode === 'year' && (
          <label>
            Year
            <input
              type="number"
              min="1"
              max="9999"
              value={year}
              onChange={(event) => {
                setYear(event.target.value)
                reset()
              }}
            />
          </label>
        )}
        {mode === 'range' && (
          <>
            <label>
              From
              <input
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value)
                  reset()
                }}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={to}
                onChange={(event) => {
                  setTo(event.target.value)
                  reset()
                }}
              />
            </label>
          </>
        )}
        {mode === 'album' && (
          <label>
            Album
            <select
              value={collection}
              onChange={(event) => {
                setCollection(event.target.value)
                reset()
              }}
            >
              <option value="">Choose an album</option>
              {albums.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {mode === 'year' && (
        <p>
          {data?.photographed ?? 0} photographs · {data?.days ?? 0} days
          documented · {data?.favorites ?? 0} favourites ·{' '}
          {data?.collectionCount.filter((row) => row.kind === 'album').length ??
            0}{' '}
          albums created ·{' '}
          {data?.collectionCount.filter((row) => row.kind === 'story').length ??
            0}{' '}
          stories created
        </p>
      )}
      <p className="ml-no-print">
        Select the photographs to share. A hidden photograph can appear only if
        you explicitly select it. Choose a narrower date range or album for
        larger collections.
      </p>
      <Form
        label="Export selection"
        submit={async (data) => {
          if (!chosen.length) throw Error('Select photographs to export.')
          if (value(data, 'format') === 'portable') {
            if (chosen.length > 40)
              throw Error('Select up to 40 photographs for a portable ZIP.')
            await portable(db, chosen, privateText)
          } else {
            if (chosen.length > 60)
              throw Error('Select up to 60 photographs for a collage.')
            await exportCollage(db, chosen, {
              title,
              dates,
              captions: privateText,
              format: value(data, 'format') === 'jpeg' ? 'jpeg' : 'png',
            })
          }
        }}
      >
        <div className="ml-fields">
          <label>
            Export title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            Format
            <select name="format">
              <option value="png">PNG collage</option>
              <option value="jpeg">JPEG collage</option>
              <option value="portable">Portable photographs ZIP</option>
            </select>
          </label>
          <label>
            Print background
            <select
              value={tone}
              onChange={(event) => setTone(event.target.value)}
            >
              <option value="paper">Album paper</option>
              <option value="white">White</option>
            </select>
          </label>
          <label>
            Print layout
            <select
              value={layout}
              onChange={(event) => setLayout(event.target.value)}
            >
              <option value="sheet">Contact sheet</option>
              <option value="prints">Large prints</option>
            </select>
          </label>
        </div>
        <label className="ml-check">
          <input
            type="checkbox"
            checked={dates}
            onChange={(event) => setDates(event.target.checked)}
          />
          Include dates on contact sheets
        </label>
        <label className="ml-check">
          <input
            type="checkbox"
            checked={privateText}
            onChange={(event) => include(event.target.checked)}
          />
          Include private captions or descriptions where supported
        </label>
        <div className="ml-select">
          {candidates.slice(0, 120).map((row) => (
            <label key={row.id} className="ml-check">
              <input
                type="checkbox"
                checked={selected.includes(row.id)}
                onChange={(event) =>
                  setSelected((old) =>
                    event.target.checked
                      ? [...old, row.id]
                      : old.filter((id) => id !== row.id),
                  )
                }
              />
              {row.date} · {row.caption || 'Photograph'}
              {row.hidden ? ' · excluded from resurfacing' : ''}
            </label>
          ))}
        </div>
        {candidates.length > 120 && (
          <p>
            Showing the first 120 photographs. Narrow the range for older
            entries.
          </p>
        )}
      </Form>
      <div className="ml-actions">
        <button disabled={!chosen.length} onClick={() => window.print()}>
          Print contact sheet
        </button>
      </div>
      <article
        className={
          'ml-export ml-export-' + tone + (privateText ? ' ml-share-text' : '')
        }
      >
        <h2>{title}</h2>
        {chosen.length ? (
          <div
            className={
              'ml-grid ' +
              (layout === 'sheet' ? 'ml-contact' : 'ml-large-prints')
            }
          >
            {chosen.map((row) => (
              <figure className="ml-print" key={row.id}>
                <Image db={db} photo={row} />
                <figcaption>
                  {dates && row.date}
                  {privateText && row.caption && (
                    <span className="ml-private"> {row.caption}</span>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <Grid db={db} rows={[]} />
        )}
      </article>
    </>
  )
}
export default function Workshop(
  props: MemoryContext & { mode: 'storage' | 'compare' | 'exports' },
) {
  if (props.mode === 'storage') return <Storage {...props} />
  if (props.mode === 'compare') return <Compare {...props} />
  return <Exports {...props} />
}
