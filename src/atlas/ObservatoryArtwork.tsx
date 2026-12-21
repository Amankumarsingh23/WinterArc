import { useId, useState } from 'react'

const stars = [
  [108, 128],
  [135, 93],
  [178, 91],
  [201, 58],
  [236, 100],
  [258, 44],
  [287, 79],
  [327, 56],
  [355, 94],
  [382, 62],
  [419, 53],
  [450, 88],
  [480, 72],
  [516, 108],
  [550, 135],
  [404, 119],
  [158, 144],
  [280, 128],
  [466, 132],
  [536, 165],
  [230, 147],
]
import { lazy, Suspense } from 'react'
import { windowLight } from './local-sky'
const Mountains = lazy(() => import('./Mountains'))
const Harbour = lazy(() => import('./Harbour'))
import { shapes, type Study } from './study'
const Interior = lazy(() => import('./Interior'))
const WeatherArt = lazy(() => import('./WeatherArt'))
const scenes = [
  Mountains,
  Harbour,
  lazy(() => import('./Tea')),
  lazy(() => import('./City')),
  lazy(() => import('./Ghats')),
  lazy(() => import('./Lake')),
  lazy(() => import('./Desert')),
  lazy(() => import('./Railway')),
]
export function ObservatoryArtwork({
  date,
  study,
  shape,
  photo,
  ink,
}: {
  date: Date
  study: Study
  shape: number
  photo?: string
  ink: boolean
}) {
  const Landscape = scenes[study.view]
  const frame = shapes[shape]
  const [wall, wood, , trim] = study.palette
  const light = windowLight(date)
  const id = useId()
  return (
    <svg
      style={light.colors as React.CSSProperties}
      className="observatory-art"
      viewBox="0 0 630 365"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={id + 'arch'}>
          <path d={frame} />
        </clipPath>
        <linearGradient
          id={id + 'sky'}
          x2="0"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor="var(--sky-high)" />
          <stop offset="1" stopColor="var(--sky-low)" />
        </linearGradient>
        <linearGradient
          id={id + 'wood'}
          x2="0"
          y2="1"
          gradientUnits="objectBoundingBox"
        >
          <stop stopColor={wood} />
          <stop offset=".55" stopColor={wood} />
          <stop offset="1" stopColor="#2b211b" />
        </linearGradient>
        <pattern
          id={id + 'wall'}
          width="31"
          height="31"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M0 0h31M8 31V0m15 31V0"
            fill="none"
            stroke="#8a6b4d"
            opacity=".10"
          />
        </pattern>
      </defs>
      <rect width="630" height="365" fill={wall} />
      <rect width="630" height="295" fill={'url(#' + id + 'wall)'} />
      <g clipPath={'url(#' + id + 'arch)'}>
        <rect width="630" height="280" fill={'url(#' + id + 'sky)'} />
        <g opacity={light.dark} fill="#f6e8bf">
          {stars.map(([x, y], i) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r={i % 5 ? 1 : 1.6}
              opacity={0.38 + (i % 4) * 0.18}
            />
          ))}
          <path
            d="M258 44 287 79 327 56 355 94M135 93l43-2 23-33"
            opacity=".24"
            fill="none"
            stroke="#f6e8bf"
            strokeDasharray="3 4"
          />
        </g>
        <g
          transform={`translate(${light.x} ${light.y})`}
          fill="#ffebbc"
          opacity={light.visibility}
        >
          <circle r="43" opacity=".09" />
          <circle r="34" fill="none" stroke="#ffdfab" opacity=".42" />
          {light.night ? <path d={light.moon} /> : <circle r="24" />}
        </g>
        <Suspense fallback={null}>
          <Landscape seed={study.seed} darkness={light.dark} />
        </Suspense>
        <rect
          width="630"
          height="280"
          fill="#08162c"
          opacity={light.dark * 0.19}
        />
        {photo && (
          <image
            href={photo}
            x="70"
            y="12"
            width="490"
            height="260"
            preserveAspectRatio="xMidYMid slice"
            style={{
              filter: ink ? 'grayscale(1) sepia(.65) contrast(1.4)' : 'none',
            }}
          />
        )}
        <Suspense fallback={null}>
          <WeatherArt date={date} seed={study.seed} night={light.night} />
        </Suspense>
        <path d="M315 10v260M60 157h510" stroke="#503b2a" strokeWidth="8" />
        <path d="M314 10v260M60 156h510" stroke={trim} strokeWidth="1.4" />
      </g>
      <path d={frame} fill="none" stroke="#241c19" strokeWidth="16" />
      <path d={frame} fill="none" stroke={trim} strokeWidth="7" />
      <path d={frame} fill="none" stroke="#ffe3b2" strokeWidth="1.4" />
      <path
        d="M62 267h506l17 13H46Z"
        fill="#8b6643"
        stroke="#c09562"
        strokeWidth="1"
      />
      <rect y="283" width="630" height="82" fill={'url(#' + id + 'wood)'} />
      <path
        d="M0 288h630m-630 51c135-11 245 9 370 1s181-10 260-4m-630 15c207-12 294 10 431 3s140-8 199-10"
        fill="none"
        stroke="#b3814e"
        opacity=".25"
      />
      <Suspense fallback={null}>
        <Interior
          shape={shape}
          id={id}
          study={study}
          dark={light.dark}
          x={light.x}
          hour={date.getHours() + date.getMinutes() / 60}
        />
      </Suspense>
      <g transform={study.flip ? 'translate(630) scale(-1 1)' : ''}>
        <ellipse
          cx="548"
          cy="336"
          rx="61"
          ry="9"
          fill="#261917"
          opacity=".58"
        />
        <g
          transform={`translate(${505 + study.variant * 7} 247)`}
          stroke="#211d1a"
          strokeLinejoin="round"
        >
          <path
            d="M32 32l-18 55m18-55 30 52m-30-52 7 55"
            stroke="#161513"
            strokeWidth="8"
          />
          <path
            d="M32 32l-18 55m18-55 30 52m-30-52 7 55"
            stroke="#a88151"
            strokeWidth="2"
          />
          <path d="m-13 42 77-54 14 18-78 49Z" fill="#b28d58" strokeWidth="2" />
          <path d="m40 10 22-18 15 17-24 16Z" fill="#c5a276" strokeWidth="2" />
          <ellipse
            cx="71"
            cy="-6"
            rx="8"
            ry="13"
            transform="rotate(-38 71 -6)"
            fill="#17292d"
            stroke="#d9b478"
            strokeWidth="2"
          />
          <path d="m-18 45 12-9 10 15-13 9Z" fill="#654d37" strokeWidth="2" />
        </g>
        <path
          d="M497 291l72-49m-51 35 10 15m23-38 11 15"
          stroke="#f1ce88"
          strokeWidth="2"
        />
        <ellipse
          cx={573 + study.variant * 7}
          cy="237"
          rx="3"
          ry="5"
          fill="var(--sky-low)"
        />
      </g>
    </svg>
  )
}

export function DeskCompass() {
  const [turn, setTurn] = useState(false)
  return (
    <button
      className="desk-compass"
      type="button"
      aria-label="Align the compass"
      aria-pressed={turn}
      onClick={() => setTurn(!turn)}
    >
      <svg viewBox="0 0 90 90" aria-hidden="true">
        <circle cx="45" cy="47" r="41" fill="#171612" opacity=".65" />
        <circle
          cx="45"
          cy="43"
          r="38"
          fill="#3d2d20"
          stroke="#a9804d"
          strokeWidth="4"
        />
        <circle
          cx="45"
          cy="43"
          r="32"
          fill="#d7b981"
          stroke="#f1d393"
          strokeWidth="1.6"
        />
        <circle
          cx="45"
          cy="43"
          r="25"
          fill="none"
          stroke="#8b6947"
          strokeDasharray="2 3"
        />
        <path
          d="M45 18v50M20 43h50m-43-18 36 36m-36 0 36-36"
          fill="none"
          stroke="#806244"
          opacity=".45"
        />
        <text x="45" y="15" textAnchor="middle" fontSize="7" fill="#463429">
          N
        </text>
        <g className="compass-needle">
          <path d="M45 18 52 42 45 68 38 43Z" fill="#694734" />
          <path d="m45 18 7 24-7 1Z" fill="#9e5c43" />
          <path d="M45 68 38 43h7Z" fill="#f2db9a" />
          <circle cx="45" cy="43" r="3.3" fill="#34291f" stroke="#f0d8a0" />
        </g>
      </svg>
    </button>
  )
}
