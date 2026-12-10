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
const pines = [
  [117, 230, 0.72],
  [135, 233, 1],
  [166, 220, 0.54],
  [194, 224, 0.67],
  [233, 242, 0.66],
  [408, 221, 0.68],
  [431, 233, 0.85],
  [470, 226, 0.7],
  [495, 218, 0.91],
  [527, 231, 0.82],
  [555, 239, 1],
  [570, 247, 0.8],
]

export function ObservatoryArtwork() {
  const id = useId()
  return (
    <svg className="observatory-art" viewBox="0 0 630 365" aria-hidden="true">
      <defs>
        <clipPath id={id + 'arch'}>
          <path d="M72 263V147C72 73 182 20 315 20s243 53 243 127v116Z" />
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
          <stop stopColor="#7c5738" />
          <stop offset=".28" stopColor="#4a3426" />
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
      <rect width="630" height="365" fill="#24201b" />
      <rect width="630" height="295" fill={'url(#' + id + 'wall)'} />
      <g clipPath={'url(#' + id + 'arch)'}>
        <rect width="630" height="280" fill={'url(#' + id + 'sky)'} />
        <g className="observatory-stars" fill="#f6e8bf">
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
        <g className="observatory-orb">
          <circle r="43" fill="var(--sky-orb)" opacity=".09" />
          <circle r="34" fill="none" stroke="var(--sky-orb)" opacity=".24" />
          <circle r="26" fill="var(--sky-orb)" />
          <path
            className="observatory-moon"
            d="M9-23A26 26 0 0 0 22 13 26 26 0 0 0 9-23Z"
            fill="var(--sky-high)"
            opacity=".37"
          />
        </g>
        <path
          d="M0 218l46-18 97-77 34 25 35-41 85 80 36-26 47 32 108-92 97 89 45 9v86H0Z"
          fill="var(--sky-mountain)"
        />
        <path
          d="m45 201 98-78 34 25 35-41 85 80-51-27-34-27-33 34-37-20-32 25Z M394 182l94-81 76 69-54-30-22-18-35 33-16-5Z"
          fill="var(--sky-snow)"
          opacity=".8"
        />
        <path
          d="M0 221q126-38 231 2t233-7q107-36 166 16v88H0Z"
          fill="var(--sky-hills)"
        />
        <path
          d="M0 241q118-33 232 13t187-1q108-42 211-21v55H0Z"
          fill="var(--sky-field)"
        />
        <path
          d="M318 219q42 14 4 27-53 17 39 26"
          fill="none"
          stroke="var(--sky-low)"
          opacity=".58"
          strokeWidth="4"
        />
        <g fill="var(--sky-trees)">
          {pines.map(([x, y, s]) => (
            <path
              key={x}
              transform={'translate(' + x + ' ' + y + ') scale(' + s + ')'}
              d="M0-28 9-11H5l8 13H2v7h-4V2h-11l8-13h-4Z"
            />
          ))}
        </g>
      </g>
      <path
        d="M60 273V146C60 65 176 12 315 12s255 53 255 134v127Z"
        fill="none"
        stroke="#191612"
        strokeWidth="15"
      />
      <path
        d="M72 263V147C72 73 182 20 315 20s243 53 243 127v116Z"
        fill="none"
        stroke="#a78357"
        strokeWidth="6"
      />
      <path
        d="M79 259V148c0-70 107-122 236-122s236 52 236 122v111Z"
        fill="none"
        stroke="#e6c894"
        strokeWidth="1"
        opacity=".57"
      />
      <path d="M315 22v240m-243-105h485" stroke="#503b2a" strokeWidth="8" />
      <path d="M314 23v238M74 156h481" stroke="#b58b59" strokeWidth="1.4" />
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
      <g transform="translate(434 243)" stroke="#211d1a" strokeLinejoin="round">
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
        d="M232 313l90-14 29 36-100 18Z"
        fill="#25201d"
        stroke="#a27b55"
        strokeWidth="2"
      />
      <path d="M234 306l83-13 28 35-51 5-45 17Z" fill="#ccb184" />
      <path
        d="m279 302 15 31m-46-17 28-6m-24 12 28-6m-25 11 29-7m4-14 28-5m-23 11 28-5"
        stroke="#806345"
        opacity=".64"
      />
      <path
        d="M32 297h88v9H32zm10-19h76v19H42z"
        fill="#405752"
        stroke="#191a17"
        strokeWidth="2"
      />
      <path d="M48 285h62m-60 6h54" stroke="#b9a47e" opacity=".5" />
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
