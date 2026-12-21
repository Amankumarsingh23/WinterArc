import { Link } from 'react-router-dom'
import type { Study } from './study'
import { objects, type Kind } from './desk-signals'
const drawings = {
  library: (
    <>
      <path fill="#853635" d="M6 3h39v35H6Z" />
      <path stroke="#eccb91" d="M11 4v33m5-27h23" />
      <path fill="#f7b553" d="M30 24v17l4-4 4 4V24" />
    </>
  ),
  cinema: (
    <>
      <path fill="#df995c" d="M1 8h48v9q-8 4 0 8v9H1v-9q8-4 0-8Z" />
      <path d="M35 9v24" stroke="#683825" strokeDasharray="2 2" />
      <path fill="#753627" d="M19 12l3 6h7l-6 5 2 6-6-4-6 4 2-6-6-5h7Z" />
    </>
  ),
  memories: (
    <>
      <path fill="#302c2c" stroke="#edcb8f" d="M2 10h10l4-7h17l5 7h10v27H2Z" />
      <circle
        cx="25"
        cy="23"
        r="12"
        fill="#172d37"
        stroke="#c09354"
        strokeWidth="3"
      />
      <circle cx="21" cy="20" r="4" fill="#9db9b8" />
    </>
  ),
  playground: (
    <>
      <path fill="#ffe2ac" d="M0 17l12 18h26l12-18-13 5-12-19-12 19Z" />
      <path fill="#b7875b" d="M0 17l25 9 25-9-25 17Z" />
    </>
  ),
  explorer: (
    <>
      <path fill="#f5dda9" d="M2 8l15-5 16 5 15-5v30l-15 5-16-5-15 5Z" />
      <path fill="#86a289" d="M17 3l16 5v30l-16-5Z" />
      <path
        fill="none"
        stroke="#904b34"
        strokeDasharray="3 2"
        strokeWidth="2"
        d="M6 24Q25 7 30 24L43 13"
      />
    </>
  ),
}
export default function DeskItems({
  recent,
  allowed,
  study,
}: {
  recent: Kind[]
  allowed: string[]
  study: Study
}) {
  return recent
    .filter((k) => allowed.includes(k))
    .map((kind, i) => {
      const x = [425, 344, 412][i]
      return (
        <Link
          key={kind}
          className="study-object"
          style={{
            left: (study.flip ? 580 - x : x) / 6.3 + '%',
            bottom: [3, 22, 19][i] + '%',
          }}
          to={'/atlas/' + kind}
          aria-label={'Open ' + objects[kind][2]}
          title={objects[kind][2]}
        >
          <svg viewBox="0 0 50 42" aria-hidden="true">
            {drawings[kind]}
          </svg>
        </Link>
      )
    })
}
