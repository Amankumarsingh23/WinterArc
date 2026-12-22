import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { ArrowRight, BookImage, CalendarDays, FileSearch, GalleryVerticalEnd, Plus, Search, Snowflake } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useRef } from 'react'
import { winterArc, type Destination } from './destinations'
import { openCapture } from './capture-trigger'
import { ObservatoryArtwork, DeskCompass } from './ObservatoryArtwork'
import { arrange, readStudy, saveStudy, type Choices } from './study'
import { localSky, windowLight } from './local-sky'
import { readResume, resumeDestination } from './resume'
import './observatory.css'

const DeskLinks = lazy(() =>
  import('./ObservatoryContext').then((module) => ({
    default: module.DeskLinks,
  })),
)
const StudyExtras = lazy(() => import('./StudyExtras'))
const ObservatoryContext = lazy(() => import('./ObservatoryContext'))

export function Observatory({
  items,
  children,
}: {
  items: Destination[]
  children: ReactNode
}) {
  const [now, setNow] = useState(() => new Date())
  const [choices, setChoices] = useState(readStudy)
  const [saved, setSaved] = useState(true)
  const [panel, setPanel] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const scene = useRef<HTMLDivElement>(null)
  const [moving, setMoving] = useState(false)
  useEffect(() => {
    const element = scene.current
    if (!element || !choices.motion) return
    let visible = false
    const sync = () => setMoving(visible && !document.hidden && !panel)
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(element)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [choices.motion, quiet, panel])
  const study = arrange(windowLight(now).day, choices)
  const updateStudy = (next: Choices) => {
    setChoices(next)
    setSaved(saveStudy(next))
  }
  const artwork = (
    <ObservatoryArtwork
      date={now}
      study={study}
      shape={choices.shape}
      ink={choices.ink}
    />
  )
  const [resume] = useState(readResume)
  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = window.setInterval(update, 30000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const { phase, greeting, season } = localSky(now)
  const candidate = resumeDestination(resume)
  const previous =
    candidate && items.some((item) => item.id === candidate.id)
      ? candidate
      : null
  return (
    <>
      <section className="observatory" data-sky={phase} data-season={season}>
        <div className="observatory-copy">
          <p className="observatory-greeting">
            {greeting} <span aria-hidden="true">·</span>{' '}
            <time>
              {new Intl.DateTimeFormat(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              }).format(now)}
            </time>
          </p>
          <h1>A life in progress.</h1>
          <div className="atlas-actions">
            <button
              type="button"
              className="atlas-button atlas-button-primary"
              onClick={() => openCapture()}
            >
              <Plus size={17} /> Quick capture
            </button>
            <Link
              className="atlas-button atlas-button-outline"
              to={winterArc.capture}
            >
              <Snowflake size={17} /> Winter Arc log
            </Link>
            <Link
              className="atlas-button atlas-button-outline"
              to="/atlas/discover"
            >
              <Search size={17} /> Discover
            </Link>
            <Link
              className="atlas-button atlas-button-outline"
              to="/atlas/research"
            >
              <FileSearch size={17} /> Research Desk
            </Link>
            <Link
              className="atlas-button atlas-button-outline"
              to="/atlas/keepsakes"
            >
              <GalleryVerticalEnd size={17} /> Keepsakes
            </Link>
            <Link
              className="atlas-button atlas-button-outline"
              to="/atlas/wrapped"
            >
              <BookImage size={17} /> Life Wrapped
            </Link>
            <Link
              className="atlas-button atlas-button-outline"
              to="/atlas/modules"
            >
              Open launcher <ArrowRight size={17} />
            </Link>
          </div>
          {previous && (
            <Link className="observatory-resume" to={resume}>
              Continue in {previous.title}
              <ArrowRight size={15} />
            </Link>
          )}
        </div>
        <div
          className="observatory-scene"
          ref={scene}
          data-flip={study.flip}
          data-moving={choices.motion && moving && !panel}
          data-room={study.room}
        >
          <Suspense fallback={artwork}>
            {panel || quiet || choices.photo ? (
              <StudyExtras
                {...{
                  items,
                  choices,
                  study,
                  now,
                  panel,
                  setPanel,
                  saved,
                  updateStudy,
                  quiet,
                  setQuiet,
                }}
              />
            ) : (
              artwork
            )}
          </Suspense>
          <Suspense fallback={null}>
            <DeskLinks {...{ choices, items, study, now, updateStudy }} />
          </Suspense>
          <DeskCompass />
          <div className="study-controls">
            <button type="button" onClick={() => setPanel(true)}>
              Change the view
            </button>
            <button type="button" onClick={() => setQuiet(true)}>
              Quiet mode
            </button>
          </div>
        </div>
      </section>
      <div className="observatory-desk">
        <Suspense fallback={children}>
          <ObservatoryContext
            showMemories={items.some((item) => item.id === 'memories')}
          >
            {children}
          </ObservatoryContext>
        </Suspense>
      </div>
      <section className="atlas-section study-time">
        <div className="atlas-section-title">
          <h2>Through time</h2>
        </div>
        <div className="atlas-actions">
          {' '}
          {items.some((item) => item.id === 'life-calendar') && (
            <Link
              className="atlas-button atlas-button-outline"
              to="/atlas/calendar/day"
            >
              <CalendarDays size={17} /> Day Machine
            </Link>
          )}

        </div>
      </section>
    </>
  )
}
