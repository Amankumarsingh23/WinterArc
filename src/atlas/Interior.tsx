import { shapes, type Study } from './study'
const brass = '#d2a45e',
  ink = '#241d1b'
export default function Interior({
  study: s,
  shape,
  id,
  dark,
  hour,
  x,
}: {
  study: Study
  shape: number
  id: string
  dark: number
  hour: number
  x: number
}) {
  const [wall, wood, accent, trim] = s.palette
  const lamp = s.lamp < 0 ? dark : s.lamp
  const book = [0, 33, -17][s.variant]
  return (
    <>
      <defs>
        <radialGradient id={id + 'pool'}>
          <stop stopColor="#fff0a2" stopOpacity=".82" />
          <stop offset="1" stopColor="#ff992b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + 'metal'} x2="0" y2="1">
          <stop stopColor="#71451e" />
          <stop offset=".25" stopColor="#ffe6a2" />
          <stop offset=".58" stopColor="#c08a44" />
          <stop offset="1" stopColor="#533521" />
        </linearGradient>
      </defs>
      {s.room === 0 ? (
        <g fill={wood} stroke={trim}>
          <path d="M0 70l57 54v148L0 281Z" />
          {Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              d={`M5 ${91 + i * 14}L52 ${130 + i * 11}v6L5 ${98 + i * 14}Z`}
            />
          ))}
        </g>
      ) : s.room === 1 ? (
        <g fill="#eec7a2" stroke="#b37c5f">
          {[0, 1].map((i) => (
            <g key={i} transform={i ? 'translate(630) scale(-1 1)' : ''}>
              <path d="M0 0H185Q160 74 39 168L72 275L0 267Z" />
              <path
                fill="none"
                d="M133 0Q115 83 28 167L45 269M86 0Q90 64 18 167L20 267"
              />
              <path stroke={brass} strokeWidth="9" d="M0 165l40 4" />
            </g>
          ))}
        </g>
      ) : s.room === 2 ? (
        <g fill="none" stroke={trim} opacity=".8" transform="rotate(-7 35 137)">
          <path fill={wall} d="M7 83h56v98H7Z" />
          <circle cx="35" cy="132" r="25" />
          <ellipse cx="35" cy="132" rx="11" ry="25" />
          <path d="M10 132h50m-25-28v55M16 98l16 27 17-6-11 24 15 20" />
          {[
            [16, 98],
            [32, 125],
            [49, 119],
            [38, 143],
            [53, 163],
          ].map(([a, b]) => (
            <circle key={a} cx={a} cy={b} r="2" fill={trim} />
          ))}
        </g>
      ) : (
        <g fill={accent}>
          <path d="M0 179h63v6H0ZM12 146h34l-6 32H19Z" />
          <path d="M28 147q-30-30-13-40q13 2 13 40q1-61 20-54q12 12-20 54q28-35 32-16q-2 11-32 16" />
        </g>
      )}
      {s.room !== 1 && (
        <g transform="translate(595 128)" stroke={trim} fill={accent}>
          <circle r="27" strokeWidth="3" />
          <circle r="22" strokeDasharray="1 10.52" strokeWidth="3" />
          <path
            d="M0 0V-14"
            strokeWidth="3"
            transform={`rotate(${hour * 30})`}
          />
          <path d="M0 0V-19" transform={`rotate(${hour * 360})`} />
        </g>
      )}
      <path
        fill="#0d132a"
        opacity={dark * 0.37}
        fillRule="evenodd"
        d={'M0 0h630v365H0Z ' + shapes[shape]}
      />
      <g transform={s.flip ? 'translate(630) scale(-1 1)' : ''}>
        {Array.from({ length: 11 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${285 + i * 7}q145 ${(i % 3) * 6 - 6} 320 1t320 -3`}
            stroke={trim}
            opacity=".21"
            fill="none"
          />
        ))}
        <path d="M0 357h630v8H0" fill={ink} stroke={trim} />
        <g
          opacity={0.21 * (1 - dark)}
          transform={`skewX(${((s.flip ? 1 : -1) * (x - 330)) / 6}) translate(${(s.flip ? -1 : 1) * (x - 330) * 2} 0)`}
          fill="#ffdb8d"
        >
          <path d="M78 284h224v28H78Zm245 0h221v28H323ZM78 318h224v37H78Zm245 0h221v37H323Z" />
        </g>
        <ellipse
          cx="103"
          cy="291"
          rx="213"
          ry="133"
          fill={'url(#' + id + 'pool)'}
          opacity={lamp}
        />
        <g transform={`translate(${s.variant === 2 ? 112 : 72} 306)`}>
          <ellipse rx="54" ry="8" fill={ink} opacity=".6" />
          <path
            fill={'url(#' + id + 'metal)'}
            stroke={ink}
            d="M-31 0q2-9 20-9l8-12v-55h6v55l8 12Q28-9 31 0Z"
          />
          <ellipse
            cy="-67"
            rx="45"
            ry="8"
            fill={lamp > 0.2 ? '#ffe695' : trim}
          />
          <path
            fill={accent}
            stroke={brass}
            strokeWidth="2"
            d={
              [
                'M-48-67Q-48-98-34-98H34Q48-98 48-67Z',
                'M-43-67l17-49h52l17 49Z',
                'M-45-67a45 42 0 0 1 90 0Z',
                'M-35-67v-33h70v33Z',
              ][s.room]
            }
          />
          <path stroke="#fff2c3" opacity=".57" d="M-25-87h37" strokeWidth="3" />
          <path stroke={brass} d="M30-67v26" />
          <circle cx="30" cy="-41" r="3" fill={brass} />
          <ellipse
            cy="-55"
            rx="67"
            ry="37"
            fill={'url(#' + id + 'pool)'}
            opacity={lamp}
          />
        </g>
        <g transform={`translate(${s.variant === 2 ? 9 : 25} 342)`}>
          {[accent, '#863e30', wall].slice(0, 2 + (s.seed % 2)).map((c, i) => (
            <g key={i} transform={`translate(${(i % 2) * 9} ${-11 * i})`}>
              <rect width="85" height="11" rx="3" fill={c} stroke={ink} />
              <path stroke={brass} d="M7 1v9m4-9v9m59-9v9m4-9v9M23 5h32" />
            </g>
          ))}
        </g>
        <g
          transform={`translate(${book + 292} 322) rotate(${[-9, 5, -3][s.variant]})`}
        >
          <ellipse rx="96" ry="23" cy="12" fill={ink} opacity=".54" />
          <path
            d="M-77-23H59L80 26H-60Z"
            fill={accent}
            stroke={brass}
            strokeWidth="2"
          />
          <path
            d="M-72-24Q-34-34-6-24Q27-33 55-24L73 21Q41 13 9 23Q-30 14-57 21Z"
            fill={dark > 0.4 ? '#d4b58b' : '#f7dfad'}
            stroke="#a67d54"
          />
          <path d="M-6-24L9 23" stroke="#97684a" />
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              d={`M${-61 + i * 2} ${-16 + i * 6}q21-4 47 0m19 0q24-4 45 0`}
              stroke="#9a7455"
              fill="none"
              opacity=".68"
            />
          ))}
          <path fill="#a93e32" d="M-25-24l12 57 3-5 5 3-13-55Z" />
          <path stroke={ink} strokeWidth="6" d="M21 22L67-12" />
          <path fill={brass} d="M18 20l6 5-12 3Zm39-30 4-3 5 7-4 3Z" />
        </g>
        {hour >= 5 && hour < 12 ? (
          <g transform={`translate(${s.variant === 2 ? 197 : 221} 288)`}>
            <ellipse rx="29" ry="7" fill={trim} />
            <path
              stroke="#eedab6"
              strokeWidth="5"
              fill="none"
              d="M14-21q25-3 2 15"
            />
            <path d="M-19-27h38Q18 2 0 0Q-18 2-19-27" fill="#ecdcb8" />
            <ellipse cy="-27" rx="17" ry="4" fill="#492c21" stroke="#fff0cf" />
            <path
              className="study-steam"
              d="M-6-35q-9-9 0-17t0-15M5-34q-7-6 0-13t0-11"
              fill="none"
              stroke="#fff9df"
              strokeWidth="2"
              opacity=".74"
            />
          </g>
        ) : (
          <g transform="translate(191 277)" fill={brass}>
            <path d="M-15-33h30v4h-30Zm0 32h30v4h-30ZM-12-30h2v30h-2Zm22 0h2v30h-2Z" />
            <path
              d="M-8-28h16Q6-18 0-15L8-2H-8L0-15Q-7-18-8-28"
              fill="#e7bf74"
              opacity=".85"
            />
          </g>
        )}
      </g>
    </>
  )
}
