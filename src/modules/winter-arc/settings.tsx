import { saveArc, viewArc } from '../arcs/repository'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Archive, Download, Plus, ShieldCheck, Upload } from 'lucide-react'
import {
  download,
  exportCsv,
  makeBackup,
  readBackup,
  restore,
  type Backup,
} from '../../core/backup'
import { updatePreferences } from '../../core/settings'
import { catalogFields, Dialog, EditForm } from './forms'
import {
  formatDay,
  stampRow,
  type Data,
  type Row,
  type WinterDB,
} from './model'
import { PageHead, type ScreenProps } from './screens'

function StorageUsage({ all }: { all: Data }) {
  const [estimate, setEstimate] = useState<StorageEstimate>()
  useEffect(() => {
    let active = true
    void navigator.storage
      ?.estimate?.()
      .then((value) => {
        if (active) setEstimate(value)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [all])
  const mb = (bytes: number) =>
    (bytes / 1_000_000).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    }) + ' MB'
  return (
    <p className="hint">
      Daily photographs across arcs ·{' '}
      {mb(all.memories.reduce((total, photo) => total + photo.bytes, 0))}
      {estimate?.usage !== undefined && ' · Site storage ' + mb(estimate.usage)}
      {estimate?.quota !== undefined &&
        ' of approximately ' + mb(estimate.quota)}
    </p>
  )
}

export function Settings({
  arc,
  prefs,
  data,
  all,
  db,
  demo,
  toggleDemo,
  open,
  saved,
  today,
}: {
  all: Data
  db: WinterDB
  demo: boolean
  toggleDemo: () => Promise<void>
  saved: (text: string) => Promise<void>
} & ScreenProps) {
  const [preview, setPreview] = useState<Backup>()
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [reset, setReset] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function run(work: () => Promise<void>) {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      await work()
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Could not complete that action.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function savePrefs(input: Record<string, unknown>) {
    await updatePreferences(db, (stored) => ({
      ...input,
      active: stored.active,
      daily: input.daily as number | undefined,
      weekly: input.weekly as number | undefined,
      target: input.target as number | undefined,
    }), prefs)
    await saved('Settings saved')
  }
  async function chooseArc(next: Row<'arcs'>) {
    await viewArc(db, next.id)
    await saved('Viewing ' + next.name)
  }
  return (
    <>
      <PageHead
        eyebrow="Make it yours"
        title="Settings"
        description="Manage your preferences, arcs, and local data."
      />
      <section className="panel dashboard-panel">
        <h2>Preferences</h2>
          <Link to="/settings/studio">Data Studio · Import / Export</Link>
        <EditForm
          key={prefs.updated}
          fields={catalogFields.settings}
          initial={prefs}
          save={savePrefs}
        />
      </section>
      <section className="panel dashboard-panel">
        <div className="section-title">
          <h2>Your arcs</h2>
          <button
            className="primary"
            onClick={() =>
              open({ kind: 'catalog', table: 'arcs', newArc: true })
            }
          >
            <Plus size={16} /> Start new arc
          </button>
        </div>
        <ul className="records">
          {[...all.arcs]
            .sort((a, b) => b.start.localeCompare(a.start))
            .map((a) => (
              <li key={a.id}>
                <div className="record-info">
                  <strong>{a.name}</strong>
                  <small>
                    {formatDay(a.start, {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}{' '}
                    · {a.archived ? 'Archived' : 'Open'}
                  </small>
                </div>
                {arc.id === a.id ? (
                  <button
                    className="secondary"
                    onClick={() =>
                      open({ kind: 'catalog', table: 'arcs', row: a })
                    }
                  >
                    Edit arc
                  </button>
                ) : (
                  <button
                    className="secondary"
                    onClick={() => void run(() => chooseArc(a))}
                  >
                    View
                  </button>
                )}
              </li>
            ))}
        </ul>
        {!arc.archived && (
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await saveArc(db, {
                  ...arc,
                  ...stampRow(arc.id, arc.created),
                  archived: true,
                  state: 'Archived',
                  end: arc.end ?? (today >= arc.start ? today : arc.start),
                }, false, undefined, arc.updated)
                await saved('Arc archived')
              })
            }
          >
            <Archive size={15} /> Archive this arc
          </button>
        )}
      </section>
      <section className="panel dashboard-panel">
        <h2>
          <ShieldCheck size={20} /> Data and privacy
        </h2>
        <p><Link to="/atlas/calendar/on-this-day">Choose Life Calendar resurfacing categories</Link></p>
        <p>
          Records are saved in this browser on this device and site address.
          Backups can be used to move them to another device. Winter Arc has no
          automatic sync. Clearing site data or changing the site address can
          make the workspace unavailable. ZIP backups include private
          photographs and letters.
        </p>
        <p className="hint">
          Last backup ·{' '}
          {prefs.lastBackup
            ? new Date(prefs.lastBackup).toLocaleString(undefined, {
                timeZone: prefs.zone,
              })
            : 'None recorded'}
        </p>
        <div className="actions">
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const exported = new Date().toISOString()
                download(
                  await makeBackup(db, exported),
                  'winter-arc-backup-' + today + '.zip',
                )
                await db
                  .rows('settings')
                  .update(prefs.id, { lastBackup: exported })
                await saved('Backup downloaded')
              })
            }
          >
            <Download size={16} /> Export backup
          </button>
          <label className="secondary file-button">
            <Upload size={16} /> Import backup
            <input
              type="file"
              accept=".zip,.json,application/zip,application/json"
              aria-label="Import backup"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file)
                  void run(async () => {
                    setPreview(await readBackup(file))
                    setMode('merge')
                  })
              }}
            />
          </label>
        </div>
        <StorageUsage all={all} />
        <div className="actions csv-actions">
          {(['reading', 'dsa', 'watch', 'weight'] as const).map((key) => (
            <button
              className="secondary"
              key={key}
              onClick={() =>
                download(
                  new Blob([exportCsv(data, key)], {
                    type: 'text/csv;charset=utf-8',
                  }),
                  'winter-arc-' + key + '.csv',
                )
              }
            >
              {key === 'dsa'
                ? 'DSA'
                : key === 'watch'
                  ? 'Cinema'
                  : key === 'weight'
                    ? 'Weight'
                    : 'Reading'}{' '}
              CSV
            </button>
          ))}
        </div>
      </section>
      <section className="panel dashboard-panel">
        <h2>Demo and reset</h2>
        <p>The demo has its own storage and sample records.</p>
        <div className="actions">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => void run(toggleDemo)}
          >
            {demo ? 'Exit demo mode' : 'Enter demo mode'}
          </button>
          <button className="danger" onClick={() => setReset(true)}>
            Reset {demo ? 'demo' : 'all data'}
          </button>
        </div>
      </section>
      {error && !preview && !reset && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {preview && (
        <Dialog
          title="Review backup import"
          close={() => {
            setPreview(undefined)
            setError('')
          }}
        >
          <div className="form">
            <p>
              {preview.data.arcs.length} arcs · {preview.data.books.length}{' '}
              books · {preview.data.media.length} titles ·{' '}
              {preview.data.reading.length +
                preview.data.dsa.length +
                preview.data.watch.length +
                preview.data.weight.length +
                preview.data.journal.length +
                preview.data.activities.length}{' '}
              log entries · {preview.data.memories.length} photographs ·{' '}
              {preview.data.skills.length} skills ·{' '}
              {preview.data.letters.length} letters
            </p>
            <label className="check">
              <input
                type="radio"
                checked={mode === 'merge'}
                onChange={() => setMode('merge')}
              />{' '}
              Merge and keep existing records when IDs or daily keys match
            </label>
            <label className="check">
              <input
                type="radio"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
              />{' '}
              Replace all records in this workspace with the backup
            </label>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button
              className={mode === 'replace' ? 'danger' : 'primary'}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await restore(db, preview, mode)
                  setPreview(undefined)
                  await saved('Backup restored')
                })
              }
            >
              Confirm {mode}
            </button>
          </div>
        </Dialog>
      )}
      {reset && (
        <Dialog title="Reset this workspace?" close={() => setReset(false)}>
          <div className="form">
            <p>
              This permanently removes every arc and record in the current{' '}
              {demo ? 'demo' : 'personal'} workspace.
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await db.transaction('rw', db.tables, async () => {
                    for (const table of db.tables) await table.clear()
                  })
                  setReset(false)
                  await saved('Workspace reset')
                })
              }
            >
              Permanently reset data
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
