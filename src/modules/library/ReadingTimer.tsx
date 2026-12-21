import { useEffect, useState } from 'react'
import type { WinterDB } from '../../core/database'
import type { Book } from './repository'
import {
  activeMs,
  changeTimer,
  elapsed,
  timeRange,
  type Timer,
  type Transition,
} from './timer'

export function ReadingTimer({
  db,
  timer,
  book,
  review,
  capture,
}: {
  db: WinterDB
  timer: Timer
  book?: Book
  review: (t: Timer) => void
  capture: (book: Book) => Promise<void>
}) {
  const [now, tick] = useState(Date.now)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const running = timer.running !== undefined
  const done = timer.end !== undefined
  useEffect(() => {
    if (!running) return
    const interval = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(interval)
  }, [running])
  async function act(action: Transition | 'capture') {
    if (
      action === 'discard' &&
      !window.confirm(
        'Discard this timer? Saved Commonplace entries will stay.',
      )
    )
      return
    setBusy(true)
    setError('')
    try {
      if (action === 'capture' && book) return await capture(book)
      if (action === 'capture') return
      const next = await changeTimer(db, timer, action)
      if (next && action === 'finish') review(next)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="lib-clock" aria-label="Reading timer">
      <div>
        <strong>{book?.title ?? 'Book unavailable'}</strong>
        <small>
          {done
            ? 'Ready for review'
            : running
              ? 'Reading since'
              : 'Paused · Started'}{' '}
          {timeRange(timer)}
        </small>
      </div>
      <b role="timer">{elapsed(activeMs(timer, now))}</b>
      <div className="lib-actions">
        {book &&
          (done ? (
            <button
              className="lib-button lib-primary"
              onClick={() => review(timer)}
            >
              Review session
            </button>
          ) : (
            <>
              <button
                className="lib-button"
                disabled={busy}
                onClick={() => act(running ? 'pause' : 'resume')}
              >
                {running ? 'Pause' : 'Resume timer'}
              </button>
              <button
                className="lib-button"
                disabled={busy}
                onClick={() => act('capture')}
              >
                Capture thought
              </button>
              <button
                className="lib-button lib-primary"
                disabled={busy}
                onClick={() => act('finish')}
              >
                Finish reading
              </button>
            </>
          ))}
        <button
          className="lib-text-button"
          disabled={busy}
          onClick={() => act('discard')}
        >
          Discard
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
