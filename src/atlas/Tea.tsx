const ink = '#172f38',
  far = 'var(--sky-mountain)'
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export default function Tea({ seed }: { seed: number }) {
  return (
    <>
      <path fill={far} d="M0 88Q105 86 240 150T650 92V280H0Z" />
      <path fill="#719475" d="M0 225Q120 100 305 188T630 137V280H0Z" />
      <path fill="#305851" d="M0 211Q190 239 396 145T630 135V280H0Z" />
      {series(10).map((i) => (
        <path
          key={i}
          d={`M50 ${270 + i * 14}Q180 ${260 + i * 10} 380 ${166 + i * 12}T620 ${140 + i * 14}`}
          stroke={i % 2 ? '#a3b566' : '#688857'}
          strokeWidth={4 + i * 0.5}
          fill="none"
        />
      ))}
      <path d="M60 163Q215 168 397 272H60" fill="#214b43" />
      {series(6).map((i) => (
        <path
          key={i}
          d={`M60 ${168 + 17 * i}Q210 ${180 + 18 * i} 370 280`}
          fill="none"
          stroke="#86a65a"
          strokeWidth="9"
        />
      ))}
      <path fill="#f1d7a0" d="M391 147v-25h48v25z" />
      <path fill="#a35439" d="M380 126l25-18h28l17 18z" />
      <path stroke={ink} strokeWidth="6" d="M403 132v14m14-14v7m11-7v7" />
      {[135, 195 + (seed % 40), 475, 502].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i < 2 ? 180 : 130})`}>
          <path stroke={ink} strokeWidth="4" d="M0 0v-48" />
          <path
            fill={ink}
            d="M-29-41q1-16 16-15q12-19 28-2q19 0 18 13q-17 12-62 4"
          />
        </g>
      ))}
    </>
  )
}
