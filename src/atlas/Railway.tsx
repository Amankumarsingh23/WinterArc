const gold = '#ffda8a',
  ink = '#172f38',
  far = 'var(--sky-mountain)',
  near = 'var(--sky-hills)'
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export default function Railway({ seed }: { seed: number }) {
  return (
    <>
      <path fill={far} d="M0 58L197 157L303 198L568 91V275H0Z" />
      <path fill={near} d="M0 136Q180 179 250 248L580 126V270H0Z" />
      <g transform="rotate(-5 315 190)">
        <path fill="#48343a" d="M60 179h510v17H60Z" />
        {series(7).map((i) => (
          <path
            key={i}
            transform={`translate(${64 + i * 75} 193)`}
            fill="#392c32"
            stroke="#c18651"
            d="M0 90V0h75v90H68V41a30 30 0 0 0-60 0v49Z"
          />
        ))}
        <g transform={`translate(${360 + (seed % 85)} 178)`}>
          <g className="study-train">
            {[0, 1, 2].map((i) => (
              <g key={i} transform={`translate(${-i * 51 - 50} 0)`}>
                <path fill="#ae4934" d="M0-24h48v19H0Z" />
                <path
                  stroke={gold}
                  strokeWidth="8"
                  strokeDasharray="6 4"
                  d="M4-16h41"
                />
                <path stroke={ink} strokeWidth="5" d="M0-26h49M3-3h39" />
              </g>
            ))}
            <path fill={ink} d="M0 0v-32h22v12h19v-13h-3v-6h14v6h-4v15l9 17Z" />
            <path fill={gold} d="M5-27h11v10H5Z" />
            {series(7).map((i) => (
              <circle
                key={i}
                cx={46 - i * 14}
                cy={-45 - i * 6}
                r={5 + i * 1.9}
                opacity={0.65 - i * 0.08}
                fill="#f7edd3"
              />
            ))}
          </g>
        </g>
      </g>
      <path fill={ink} d="M0 110Q119 139 256 273H0ZM630 93L390 270H630Z" />
    </>
  )
}
