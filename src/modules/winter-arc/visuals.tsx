import { lazy, Suspense, useId } from 'react'
import { formatDay, shift } from './model'

export function Cabin({ days = 0, foreground = false }: { days?: number; foreground?: boolean }) {
  const id = useId()
  return (
    <svg
      className="cabin"
      viewBox="0 0 740 330"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#101b32" />
          <stop offset="1" stopColor="#304d60" />
        </linearGradient>
      </defs>
      {!foreground && <>
      <rect width="740" height="330" fill={'url(#' + id + ')'} />
      <circle cx="541" cy="68" r="35" fill="#e5e3cb" />
      <circle cx="553" cy="56" r="33" fill="#16223a" />
      {Array.from({ length: 48 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 107 + 19) % 740}
          cy={(i * 37 + 9) % 159}
          r={i % 7 === 0 ? 1.7 : 0.8}
          fill="#e9edf0"
          opacity={0.27 + (i % 5) * 0.12}
        />
      ))}
      </>}
      {days >= 50 && (
        <path
          d="M0 89C215 4 305 160 740 47M0 106C215 18 305 174 740 61"
          stroke="#91d9b5"
          opacity=".43"
          strokeWidth="12"
          fill="none"
        />
      )}
      {!foreground && <>
      <path
        d="m0 218 120-105 64 46 95-111 103 119 49-49 63 52 89-81 157 127v114H0Z"
        fill="#284056"
      />
      <path
        d="m184 159 95-111 85 98-68-52-17 20-15-26-32 30m262 52 89-81 74 64-64-33-11 18-15-17z"
        fill="#567085"
      />
      </>}
      <path d="M0 239Q129 174 271 231T740 204v126H0Z" fill="#496779" />
      <path d="M0 273q151-50 281-15t459-21v93H0Z" fill="#7895a4" />
      <path d="M0 301q125-23 267-5t473-17v51H0Z" fill="#a6bcc3" />
      {[
        [45, 273, 74],
        [103, 254, 56],
        [169, 266, 44],
        [605, 255, 69],
        [665, 284, 110],
        [710, 261, 68],
        [229, 245, 31],
        ...(days >= 14
          ? [
              [305, 253, 40],
              [567, 260, 47],
              [12, 303, 95],
            ]
          : []),
      ].map(([x, y, h]) => (
        <g
          key={x}
          transform={'translate(' + x + ' ' + y + ') scale(' + h / 80 + ')'}
        >
          <path
            d="M-3 0v9h6V0M0-80l13 24H7l17 21h-9L37-8Q0 0-37-8l22-27h-9l17-21h-6Z"
            fill="#213943"
          />
          <path d="m0-80 13 24-13-5-13 5m6 1-17 20 24-8 24 8" fill="#97b1b8" />
        </g>
      ))}
      {days >= 1 && (
        <g transform="translate(407 207)">
          <ellipse
            cx="20"
            cy="78"
            rx="111"
            ry="14"
            fill="#587584"
            opacity=".6"
          />
          <path d="M-54 18v52H66V16L25-21Z" fill="#624536" />
          <path
            d="M-54 35H66m-120 12H66m-120 12H66"
            stroke="#876149"
            strokeWidth="2"
          />
          <path
            d="M-67 27-14-22l42-14L89 24 73 31 27-18-23 31Z"
            fill="#d5e1e0"
          />
          <path d="m-67 27 44 4 50-49L73 31l16-7-63-62-40 14Z" fill="#a8c4c8" />
          <path d="M44-34v-23h15v38" fill="#634d46" />
          <path d="M41-58h21v5H41z" fill="#c0d0cd" />
          <path d="M-1 72V43h19v29" fill="#302d34" />
          <path
            d="M-42 41h27v20h-27ZM32 38h23v20H32Z"
            fill={days >= 7 ? '#f6c581' : '#293d46'}
            stroke="#503e3a"
            strokeWidth="3"
          />
          <path
            d="M-28 42v18m-13-9h25m59-12v18m-10-9h21"
            stroke="#694c40"
            strokeWidth="2"
          />
          {days >= 100 && (
            <path
              d="M-46 32Q10 49 68 32"
              fill="none"
              stroke="#f2c078"
              strokeDasharray="2 5"
              strokeWidth="3"
            />
          )}
        </g>
      )}
      {days >= 30 && (
        <g transform="translate(570 284)" fill="#e9edf0">
          <circle r="14" />
          <circle cy="-18" r="10" />
          <path d="m-6-26 1-9h10l1 9z" fill="#394451" />
          <path d="M-3-19h7" stroke="#c96f47" strokeWidth="3" />
        </g>
      )}
      <path d="M0 322q107-26 222-9t243 0q98-21 275-5v22H0Z" fill="#b9cccf" />
    </svg>
  )
}

export function Heatmap({
  today,
  days,
  onDay,
  weeks = 13,
}: {
  today: string
  days: string[]
  onDay: (day: string) => void
  weeks?: number
}) {
  const active = new Set(days)
  const end = shift(today, (7 - new Date(today + 'T12:00Z').getUTCDay()) % 7)
  return (
    <div className="heat-wrap">
      <div
        className="heatmap"
        style={{ gridTemplateColumns: 'repeat(' + weeks + ', minmax(0,1fr))' }}
      >
        {Array.from({ length: weeks * 7 }, (_, i) => {
          const day = shift(end, i - weeks * 7 + 1)
          return (
            <button
              className={active.has(day) ? 'logged' : ''}
              disabled={day > today}
              onClick={() => onDay(day)}
              key={day}
              aria-label={day + (active.has(day) ? ', logged' : ', no log')}
              title={day + (active.has(day) ? ' · Logged' : ' · No log')}
            />
          )
        })}
      </div>
      <div className="heat-key">
        <span>
          {formatDay(shift(end, 1 - weeks * 7))} – {formatDay(today)}
        </span>
        <span>
          <i /> No log <i className="logged" /> Logged
        </span>
      </div>
    </div>
  )
}

export function ShelfArt() {
  return (
    <svg viewBox="0 0 150 95" aria-hidden="true" className="shelf-art">
      <path d="M8 80h134" stroke="#647b81" strokeWidth="4" />
      <path d="M24 78V23h17v55" fill="#79b8a9" />
      <path d="M44 78V35h17v43" fill="#f2c078" />
      <path d="M65 78V12h17v66" fill="#b6b0e5" />
      <path d="m91 77 4-49 16 2-4 48" fill="#719baa" />
      <path d="m111 77 24-8-15-47-15 5 17 50" fill="#de9c85" />
      <path
        d="M28 30h9m11 13h9m12-22h9m21 16 8 1"
        stroke="#142333"
        strokeWidth="2"
        opacity=".65"
      />
    </svg>
  )
}

const LoadedChart = lazy(() => import('./charts'))
export function Chart(props: React.ComponentProps<typeof LoadedChart>) {
  return (
    <Suspense
      fallback={
        <section className="panel chart" aria-busy="true">
          <h3>{props.title}</h3>
          <p className="empty">Loading chart…</p>
        </section>
      }
    >
      <LoadedChart {...props} />
    </Suspense>
  )
}
