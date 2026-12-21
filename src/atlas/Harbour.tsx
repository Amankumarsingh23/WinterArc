export default function Harbour({
  seed,
  darkness,
}: {
  seed: number
  darkness: number
}) {
  return (
    <>
      <path
        fill="var(--sky-mountain)"
        d="M60 124Q110 116 169 154T299 183Q422 179 465 150T570 128V210H60Z"
      />
      <path fill="#23495b" d="M65 186H565V270H65Z" />
      <path fill="var(--sky-low)" opacity=".48" d="M65 186H565V270H65Z" />
      <g stroke="#ffe1a3">
        {Array.from({ length: 56 }, (_, i) => {
          const x = 75 + ((seed + i * 137) % 480)
          return (
            <path
              key={i}
              opacity={0.14 + (i % 4) * 0.1}
              d={`M${x} ${189 + ((i * 19) % 72)}h${7 + (i % 6) * 5}`}
            />
          )
        })}
      </g>
      <path fill="#203543" d="M330 198L392 182L458 169L570 132V216L462 204Z" />
      {[386, 418, 487, 516, 545].map((x, i) => (
        <g key={x} transform={`translate(${x} ${170 - i * 5})`}>
          <path
            fill={i % 2 ? '#b16b50' : '#d0ac80'}
            d="M-13 23V0L0-10L13 0V23Z"
          />
          <path stroke="#352d32" strokeWidth="4" d="M-16 1L0-11L16 1" />
          <path
            stroke={darkness > 0.25 ? '#ffe19c' : '#373941'}
            strokeWidth="5"
            d="M-6 5v7M5 5v7"
          />
        </g>
      ))}
      <path fill="#f4d9a6" opacity={darkness * 0.25} d="M454 97L224 76V127Z" />
      <path fill="#eed6ac" d="M438 181L446 107H462L470 181Z" />
      <path fill="#ac4834" d="M444 121H464L466 136H442ZM450 162h8v19h-8Z" />
      <path
        fill="#14293a"
        d="M438 109V104H443V90H438L454 78L470 90H465V104H470V109Z"
      />
      <path fill="#ffde87" d="M447 92h14v10h-14Z" />
      <circle
        cx="454"
        cy="97"
        r="20"
        fill="#ffd279"
        opacity={darkness * 0.23}
      />
      <path
        stroke="#233743"
        fill="none"
        strokeWidth="2"
        d="M161 89q8-3 13 4q2-8 12-9M195 70q6-2 10 3q3-7 9-7M210 89q5-2 8 3q3-6 8-6"
      />
      {[135, 233, 362, 484].map((x, i) => (
        <g
          key={x}
          transform={`translate(${x + (seed % 19)} ${[211, 238, 211, 231][i]}) scale(${[0.62, 1, 0.45, 0.73][i]})`}
        >
          <path
            fill="#173441"
            opacity=".55"
            d="M-33 14h62l-14 4h-39Zm14 8h36l-21 3Z"
          />
          <path
            stroke="#302a2b"
            fill="none"
            strokeWidth="2"
            d="M0 0V-66M-34 0L0-60L34 0"
          />
          <path
            fill={i % 2 ? '#e6bf87' : '#ba6544'}
            d="M-4-51V-6H-29Q-13-26-4-51"
          />
          <path fill="#af5036" d="M0-66l19 5-19 4Z" />
          <path fill="#172634" d="M-42-4Q0 3 42-6L30 9H-30Z M6 0v-16h18V0Z" />
          <path stroke="#efbc70" strokeWidth="2" d="M-40-2Q0 5 40-4M10-11h10" />
        </g>
      ))}
    </>
  )
}
