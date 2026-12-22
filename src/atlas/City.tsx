const far = 'var(--sky-mountain)'
const gold = '#ffda8a',
  ink = '#172f38'
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export default function City({ seed }: { seed: number }) {
  return (
    <>
      {series(3).map((j) => (
        <g key={j} fill={[far, '#945849', ink][j]}>
          {series(13).map((i) => {
            const y = 127 + j * 46 + ((i * 31 + seed + j * 7) % 63)
            return (
              <g key={i} transform={`translate(${40 + i * 46 + j * 14} ${y})`}>
                <path d="M0 120V0h50v120M-3 0v-5h56v5" />
                {i % 3 === 0 && (
                  <path d="M5-6Q4-22 24-32Q46-24 44-6M23-30v-12h2v12" />
                )}
                {[6, 21, 36].map((k) => (
                  <path
                    key={k}
                    fill={(seed + i + k + j) % 4 ? '#392f3e' : gold}
                    d={`M${k} 26v-12q4-11 8 0v12Z`}
                  />
                ))}
                <path stroke="#dda56a" d="M0 1h50m-50 33h50" />
              </g>
            )
          })}
        </g>
      ))}
      <path
        d="M180 208v-92h30v92M176 116v-7h38v7M181 106q0-13 14-26q14 13 14 26M194 83V69h2v14"
        fill="#743e38"
      />
      <path stroke={gold} strokeWidth="4" d="M189 121v17m11-17v17" />
      <path fill="none" stroke={ink} d="M50 101q148 105 253 29T580 102" />
      {series(9).map((i) => (
        <path
          key={i}
          fill={i % 2 ? gold : '#be6844'}
          d={`M${90 + i * 21} ${127 + i * 12 - i * i * 1.35}l12 3-7 11Z`}
        />
      ))}
    </>
  )
}
