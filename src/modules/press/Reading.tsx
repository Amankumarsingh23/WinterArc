import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Form, type World } from '../../core/practice-ui'
import { localDay } from '../../core/date-label'
import { discardedWhenExcluded } from '../../core/press-schema'
import {
  departmentTitles,
  sourceHref,
  type Edition,
  type Report,
  type Source,
} from './reporting'
import {
  comparisonHeading,
  issuePath,
  pressRoot,
  publishableSources,
  removeEdition,
  reportFor,
  saveEdition,
  sourceDisplay,
  studioPath,
  visibleFigures,
} from './repository'
import { CatalogueArtwork, Image } from './images'
import { PressArt } from './Press'
import { deskKeys, overviewKeys, sectionFor } from './desks'
import { periodText } from './purposes'

/** Editions from layout version 2 on. Version 1 below never changes, so papers already published keep their page. */
const Paper = lazy(() => import('./Paper'))

function Sources({
  sources,
  row,
  shareable,
  print,
  db,
}: {
  sources: Source[]
  row: Edition
  shareable: boolean
  print: boolean
  db: World['db']
}) {
  const [expanded, set] = useState(false)
  const list = print || expanded ? sources : sources.slice(0, 18)
  return (
    <>
      <ul className="press-records">
        {list.map((source) => {
          const href = sourceHref(source)
          const illustrated =
            !shareable && ['book', 'film', 'video'].includes(source.kind)
          return (
            <li
              key={source.key}
              className={illustrated ? 'press-catalogue-entry' : undefined}
            >
              {source.kind === 'photo' ? (
                <Image
                  db={db}
                  id={source.id}
                  caption={sourceDisplay(row, source, false)}
                  eager={print}
                />
              ) : (
                <>
                  {illustrated && (
                    <CatalogueArtwork
                      db={db}
                      table={source.kind === 'book' ? 'books' : 'media'}
                      id={source.id}
                      title={source.title}
                    />
                  )}
                  <div>
                    <strong>
                      {href ? (
                        <Link to={href}>
                          {sourceDisplay(row, source, shareable)}
                        </Link>
                      ) : (
                        sourceDisplay(row, source, shareable)
                      )}
                    </strong>
                    {source.date && <time>{source.date}</time>}
                    {source.detail && <p>{source.detail}</p>}
                  </div>
                </>
              )}
              {source.date &&
              row.reportedThrough &&
              source.date > row.reportedThrough ? (
                <small>Selected after the reporting cutoff</small>
              ) : (
                source.historical && <small>Historical context</small>
              )}
            </li>
          )
        })}
      </ul>
      {!print && sources.length > 18 && (
        <button className="press-no-print" onClick={() => set(!expanded)}>
          {expanded
            ? 'Show fewer records'
            : 'Show all ' + sources.length + ' records'}
        </button>
      )}
    </>
  )
}
function ComparisonChart({
  current,
  history,
}: {
  current: ReturnType<typeof visibleFigures>
  history: Report['metrics']
}) {
  const pairs = history.flatMap((earlier) => {
    const latest = current.find(
      (item) => 'comparison-' + item.key === earlier.key,
    )
    return latest?.value == null || earlier.value == null
      ? []
      : [
          {
            key: latest.key,
            label: latest.label,
            current: latest.value,
            earlier: earlier.value,
          },
        ]
  })
  if (!pairs.length) return null
  return (
    <div className="press-comparison" aria-label="Matched historical figures">
      {pairs.map((pair) => (
        <div key={pair.key}>
          <h3>{pair.label}</h3>
          {(
            [
              ['Current period', pair.current],
              ['Earlier period', pair.earlier],
            ] as const
          ).map(([label, value]) => (
            <label key={label}>
              {label} <strong>{value}</strong>
              <meter
                min={0}
                max={Math.max(1, pair.current, pair.earlier)}
                value={value}
              />
            </label>
          ))}
        </div>
      ))}
    </div>
  )
}

function PracticeChart({ metrics }: { metrics: Report['metrics'] }) {
  const values = metrics.filter(
    (item) =>
      ['new-solves', 'resolves'].includes(item.key) && item.value !== null,
  )
  const maximum = Math.max(0, ...values.map((item) => item.value ?? 0))
  if (!maximum || values.length < 2) return null
  return (
    <div
      className="press-practice-chart"
      aria-label="Identified solve activity"
    >
      {values.map((item) => (
        <label key={item.key}>
          {item.label} <strong>{item.value}</strong>
          <meter min={0} max={maximum} value={item.value ?? 0} />
        </label>
      ))}
    </div>
  )
}

function Prose({ text, dropCap = false }: { text: string; dropCap?: boolean }) {
  return text.split(/\r?\n[ \t]*\r?\n+/).map((paragraph, index) => (
    <p
      key={index}
      className={
        'press-prose' +
        (dropCap && index === 0 ? ' press-drop' : '') +
        (paragraph.length < 600 ? ' press-short-paragraph' : '')
      }
    >
      {paragraph}
    </p>
  ))
}

function Numbers({
  figures,
  charts,
}: {
  figures: ReturnType<typeof visibleFigures>
  charts: boolean
}) {
  return figures.length ? (
    <dl className={'press-figures' + (charts ? ' press-charts' : '')}>
      {figures.map((metric) => (
        <div key={metric.key}>
          <dt>{metric.label}</dt>
          <dd>
            {metric.value === null
              ? 'Unrecorded'
              : new Intl.NumberFormat().format(metric.value)}
          </dd>
        </div>
      ))}
    </dl>
  ) : (
    <p>No figures selected for this edition.</p>
  )
}
export default function Reading({
  db,
  row,
  print = false,
}: World & { row: Edition; print?: boolean }) {
  const [share, setShare] = useState(row.mode === 'Shareable')
  const [paper, setPaper] = useState('A4')
  const [opening, setOpening] = useState(false)
  const navigate = useNavigate()
  const reports = reportFor(row).filter(report => !discardedWhenExcluded.includes(report.id) || row.sections.includes(report.id))
  const reportBy = new Map(reports.map((report) => [report.id, report]))
  const sourceBy = new Map(
    [...reports.flatMap((report) => report.sources), ...row.excerpts].map(
      (source) => [source.key, source],
    ),
  )
  const coverDate = row.cover
    ? sourceBy.get('photo:' + row.cover)?.date
    : undefined
  const photoRows = share
    ? []
    : row.photoOrder.flatMap((id) =>
        sourceBy.get('photo:' + id) ? [sourceBy.get('photo:' + id)!] : [],
      )
  const excerpts = share
    ? []
    : row.excerpts.filter((source) => row.selections.includes(source.key))
  const modern = row.layoutVersion === 2
  useEffect(() => {
    // Saved as a PDF, the file takes the page title as its name.
    if (!print) return
    const before = document.title
    document.title = 'The Aman Times ' + row.number.replace(/[^\w-]+/g, ' ').trim()
    return () => void (document.title = before)
  }, [print, row.number])
  const hasSensitive = !!(
    photoRows.length ||
    excerpts.length ||
    row.cover ||
    row.articles.some((article) => article.sensitive) ||
    row.back ||
    row.coverStory
  )
  const figures = visibleFigures(
    row,
    reports.filter((report) => row.sections.includes(report.id)),
  )
  const showMain = (metric: Report['metrics'][number]) =>
    !(row.omitZero ?? true) || metric.value !== 0
  const lead = figures.filter(
    (metric) => overviewKeys.has(metric.key) && showMain(metric),
  )
  const cutoff = row.reportedThrough
  const oldPartial =
    !cutoff &&
    row.published &&
    localDay(row.zone, new Date(row.published)) < row.period.to
  const names = row.sections
    .filter(
      (id) => row.format !== 'Brief' || reportBy.get(id)?.status !== 'empty',
    )
    .map(
      (id) =>
        [
          id,
          id === 'historical'
            ? comparisonHeading(row.period, row.comparison)
            : departmentTitles[id],
        ] as const,
    )
  return (
    <>
      <div className="press-edition-controls press-no-print">
        <Link to={pressRoot + '/archive'}>Publication archive</Link>
        {print ? (
          <Link to={issuePath(row.id)}>Return to reading view</Link>
        ) : (
          <Link to={issuePath(row.id) + '/print'}>Open print preview</Link>
        )}
        {!print && (
          <Link to={studioPath(row.id) + (row.published ? '?correct=1' : '')}>
            {row.published ? 'Create corrected revision' : 'Edit draft'}
          </Link>
        )}
        {!print && row.published && (
          <button type="button" aria-pressed={!!row.favorite} onClick={() => void saveEdition(db, row, 'favorite')}>
            {row.favorite ? 'Favourite edition' : 'Add to favourites'}
          </button>
        )}
        <label className="pw-check">
          <input
            type="checkbox"
            checked={share}
            onChange={(e) => setShare(e.target.checked)}
          />{' '}
          Show shareable view
        </label>
        {print && (
          <>
            <label>
              Paper size
              <select value={paper} onChange={(e) => setPaper(e.target.value)}>
                <option>A4</option>
                <option>Letter</option>
                <option>A3</option>
              </select>
            </label>
            <button
              onClick={async () => {
                setOpening(true)
                // Photographs of the new layouts arrive together. Printing waits for them.
                for (let i = 0; i < 400 && document.querySelector('.press-newspaper.tat:not([data-ready])'); i++)
                  await new Promise((done) => setTimeout(done, 50))
                await document.fonts.ready
                await Promise.all(
                  [
                    ...document.querySelectorAll<HTMLImageElement>(
                      '.press-newspaper img',
                    ),
                  ].map((img) => img.decode().catch(() => {})),
                )
                window.print()
                setOpening(false)
              }}
              disabled={opening}
            >
              {opening ? 'Preparing print…' : 'Print or Save as PDF'}
            </button>
            <p>
              {share
                ? 'Shareable preview excludes private photographs and excerpts.'
                : hasSensitive
                  ? 'Private preview includes selected personal material.'
                  : 'Private preview has no selected photographs or excerpts.'}{' '}
              Exported files may contain personal information.
            </p>
          </>
        )}
      </div>
      {print && (
        <style>
          {'@page { size:' +
            paper +
            '; margin: ' +
            (modern ? (row.layout?.style === 'literary' ? '17mm 20mm 18mm' : '13mm 14mm 15mm') : paper === 'Letter' ? '11mm 13mm 13mm' : '15mm 15mm 17mm') +
            (modern ? '; font-family: "DM Sans Variable", system-ui, sans-serif' : '') +
            '; @bottom-left { content: ' +
            JSON.stringify(modern ? 'The Aman Times · ' + periodText(row.period) : 'The Aman Times / ' + row.period.from.slice(0, 7)) +
            '; font-size: 8pt; color: #786C59; } @bottom-right { content: counter(page); font-size: 9pt; color: #786C59; } }' +
            (modern ? ' @page :first { @bottom-left { content: none } @bottom-right { content: none } }' : '')}
        </style>
      )}
      {modern ? (
        <Suspense fallback={<p role="status">Setting the page…</p>}>
          <Paper db={db} row={row} share={share} print={print} paper={paper} />
        </Suspense>
      ) : (
      <article
        className={
          'press-newspaper ' +
          (row.theme === 'Illustrated'
            ? 'press-illustrated'
            : 'press-broadsheet') +
          ' press-' +
          row.format.toLowerCase()
        }
      >
        <header className="press-masthead">
          <p className="press-issue-line">
            <span>{row.number}</span>
            <span>{row.kind} edition</span>
            <span>
              {row.published
                ? localDay(row.zone, new Date(row.published))
                : 'Unpublished draft'}
            </span>
          </p>
          <div className="press-name">The Aman Times</div>
          <p className="press-tagline">A chronicle of a life in progress.</p>
          <p className="press-period">
            <time>{row.period.from}</time> to <time>{row.period.to}</time>
            {cutoff && cutoff < row.period.to && (
              <>
                {' '}
                {cutoff < row.period.from
                  ? 'Reporting period has not begun'
                  : 'Activity through ' + cutoff}
              </>
            )}
            {oldPartial && ' / Original activity cutoff not recorded'}
            {row.period.arcId ? ' · Explicit arc associations' : ''}
            {row.corrected ? ' · Correction ' + row.revision : ''}
          </p>
        </header>
        <section
          className={
            'press-front' +
            (!share && row.coverStory.length > 1000 ? ' press-front-long' : '')
          }
          aria-label="Front page"
        >
          <div>
            <h1>{row.headline}</h1>
            {row.subtitle && <p className="press-deck">{row.subtitle}</p>}
            {!share && row.coverStory && (
              <Prose text={row.coverStory} dropCap />
            )}
            {!row.coverStory &&
              reports.some((report) => report.status === 'recorded') && (
                <p className="press-prose">
                  This edition records activity from{' '}
                  {
                    reports.filter(
                      (report) =>
                        report.status === 'recorded' &&
                        report.id !== 'historical',
                    ).length
                  }{' '}
                  departments.
                </p>
              )}
            {!!row.selections.length && (
              <ul className="press-front-picks">
                {[...sourceBy.values()]
                  .filter(
                    (source) =>
                      row.selections.includes(source.key) &&
                      ['milestone', 'book', 'film', 'video'].includes(
                        source.kind,
                      ),
                  )
                  .slice(0, 4)
                  .map((source) => (
                    <li key={source.key}>
                      {sourceDisplay(row, source, share)}
                    </li>
                  ))}
              </ul>
            )}
          </div>
          {!share && row.cover ? (
            <Image
              db={db}
              id={row.cover}
              caption={
                (row.captions['photo:' + row.cover] ||
                  sourceBy.get('photo:' + row.cover)?.title ||
                  'Cover photograph') +
                (coverDate && cutoff && coverDate > cutoff
                  ? ' (selected after the reporting cutoff)'
                  : '')
              }
              eager={print}
            />
          ) : (
            <PressArt className="press-cover-art" />
          )}
        </section>
        {!print && (
          <nav
            className="press-contents press-no-print"
            aria-label="Issue contents"
          >
            {names.map(([id, name]) => (
              <a
                key={id}
                href={'#press-section-' + id}
                onClick={(event) => {
                  event.preventDefault()
                  const node = document.getElementById('press-section-' + id)
                  node?.scrollIntoView()
                  node?.focus()
                }}
              >
                {name}
              </a>
            ))}
          </nav>
        )}
        <div className="press-departments">
          {names.map(([id, name]) => {
            const report = reportBy.get(id)
            const sources = report ? publishableSources(row, report, share) : []
            const selectedExcerpts = excerpts.filter(
              (source) =>
                sectionFor[source.kind] === id && source.kind !== 'photo',
            )
            const sectionSources =
              id === 'photographs'
                ? [
                    ...photoRows,
                    ...sources.filter((source) => source.kind !== 'photo'),
                  ]
                : [
                    ...selectedExcerpts,
                    ...sources.filter(
                      (source) =>
                        !selectedExcerpts.some(
                          (item) => item.key === source.key,
                        ) && source.kind !== 'openedLetter',
                    ),
                  ]
            if (id === 'back' && (!row.back || share)) return null
            const metrics =
              report?.metrics.filter(
                (metric) => !row.hiddenFigures.includes(metric.key),
              ) ?? []
            const main = metrics.filter(
              (metric) =>
                (id === 'historical' || deskKeys[id]?.includes(metric.key)) &&
                !lead.some((item) => item.key === metric.key) &&
                showMain(metric),
            )
            const detail = metrics.filter((metric) => !main.includes(metric))
            const appendix = detail.filter(
              (metric) => !lead.some((item) => item.key === metric.key),
            )
            const videos =
              id === 'cinema'
                ? sectionSources.filter(
                    (source) =>
                      source.kind === 'video' ||
                      source.kind === 'videoTakeaway',
                  )
                : []
            const listings = sectionSources.filter(
              (source) => !videos.includes(source),
            )
            const articleText =
              report && (share ? report.prose : row.edits[id] || report.prose)
            return (
              <section
                key={id}
                className={
                  'press-department ' +
                  (' press-desk-' + id) +
                  (id === 'photographs' ? ' press-photo-department' : '')
                }
                id={'press-section-' + id}
                tabIndex={-1}
              >
                <div className="press-desk-intro">
                  <h2>{name}</h2>
                  {articleText && <Prose text={articleText} />}
                  {!!main.length && <Numbers figures={main} charts={false} />}
                </div>
                {id === 'numbers' ? (
                  <>
                    <Numbers figures={lead} charts={row.charts} />
                    {!print && figures.length > lead.length && (
                      <details className="press-no-print">
                        <summary>All overview figures</summary>
                        <Numbers figures={figures} charts={false} />
                      </details>
                    )}
                    {reports.some((item) => item.status === 'unavailable') && (
                      <small>
                        Some departments could not be prepared. Their figures
                        are absent.
                      </small>
                    )}
                  </>
                ) : null}
                {report && (
                  <>
                    {id === 'coding' && row.charts && (
                      <PracticeChart metrics={metrics} />
                    )}
                    {print &&
                      row.format === 'Collector' &&
                      !!appendix.length && (
                        <Numbers figures={appendix} charts={false} />
                      )}
                    {!print && !!detail.length && (
                      <details className="press-no-print">
                        <summary>Detailed figures</summary>
                        <Numbers figures={detail} charts={false} />
                      </details>
                    )}
                    {id === 'historical' && row.charts && (
                      <ComparisonChart
                        current={reports
                          .filter(
                            (item) =>
                              item.id !== 'historical' &&
                              item.status === 'recorded',
                          )
                          .flatMap((item) => item.metrics)
                          .filter(
                            (item) => !row.hiddenFigures.includes(item.key),
                          )}
                        history={report.metrics.filter(
                          (item) => !row.hiddenFigures.includes(item.key),
                        )}
                      />
                    )}
                    {report.status === 'recorded' && report.note && (
                      <p className="press-note">{report.note}</p>
                    )}
                  </>
                )}
                {id === 'editorial' &&
                  row.articles
                    .filter((article) => !share || !article.sensitive)
                    .map((article) => (
                      <article className="press-authored" key={article.id}>
                        <small>Personal editorial</small>
                        <h3>{article.title}</h3>
                        <Prose text={article.body} />
                      </article>
                    ))}
                {id === 'back' && <Prose text={row.back} />}
                {!!listings.length && (
                  <Sources
                    db={db}
                    sources={listings}
                    row={row}
                    shareable={share}
                    print={print}
                  />
                )}
                {!!videos.length && (
                  <>
                    <h3 className="press-video-heading">YouTube highlights</h3>
                    <Sources
                      db={db}
                      sources={videos}
                      row={row}
                      shareable={share}
                      print={print}
                    />
                  </>
                )}
              </section>
            )
          })}
        </div>
        <footer className="press-footer">The Atlas Press · {row.number}</footer>
      </article>
      )}
      {!print && (
        <details className="press-no-print">
          <summary>Manage edition</summary>
          <Form
            label={
              row.state === 'Archived' ? 'Restore edition' : 'Archive edition'
            }
            action={() => saveEdition(db, row, 'archive')}
          >
            <p>Keep the edition in your archive.</p>
          </Form>
          <Form
            label="Remove selected private material"
            action={async () => {
              await saveEdition(db, row, 'redact')
              setShare(true)
            }}
          >
            <p>
              Remove selected photos, excerpt copies, and articles marked
              private from the stored issue. Review your headline, cover story
              and edited prose separately.
            </p>
            <label className="pw-check">
              <input type="checkbox" required /> Confirm removal from the issue
            </label>
          </Form>
          <Form
            label="Delete edition"
            action={async () => {
              await removeEdition(db, row.id, row.updated)
              navigate(pressRoot + '/archive')
            }}
          >
            <label className="pw-check">
              <input type="checkbox" required /> Confirm deletion of this issue
              and its editorial copies
            </label>
          </Form>
        </details>
      )}
    </>
  )
}
