const gold = '#ffda8a',
  ink = '#172f38',
  far = 'var(--sky-mountain)'
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export default function Ghats({ seed }: { seed: number }) {
  return (
    <>
      <path d="M0 184q232-27 630 1v90H0" fill={far} />
      <path fill="#b37353" d="M50 126h87v23h49v-18h42v23h47v19h78v26H50Z" />
      {[124, 212, 254, 462].map((x, i) => (
        <g
          key={x}
          transform={`translate(${x} 185) scale(${[0.84, 1.28, 0.71, 0.52][i]})`}
        >
          <path
            fill="#9b5038"
            d="M-20 4v-45h-6v-5h6q11-11 20-49q9 38 20 49h6v5h-6V4Z"
          />
          <path
            stroke={gold}
            d="M-24-45h48m-40-8h32m-27-9h22M0-86v-24l16 4-16 3"
          />
          <path fill={ink} d="M-8 0v-25q8-15 16 0V0" />
        </g>
      ))}
      {series(9).map((i) => (
        <path
          key={i}
          fill={i % 2 ? '#85462f' : '#df9561'}
          d={`M55 ${180 + i * 8}L${395 - i * 23} ${193 + i * 6}l-9 7L55 ${190 + i * 8}Z`}
        />
      ))}
      {series(25).map((i) => (
        <path
          key={i}
          d={`M${330 + ((seed + i * 53) % 212)} ${200 + ((i * 17) % 61)}h${7 + (i % 6) * 5}`}
          stroke={gold}
          opacity=".6"
        />
      ))}
      <path
        fill={ink}
        d="M337 223q45 12 104-2l-19 15h-65Z M360 224v-23h49v23h-4v-19h-41v19"
      />
      <path fill="#ce713a" d="M349 205l15-14h36l20 14Z" />
    </>
  )
}
