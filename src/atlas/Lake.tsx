const near = 'var(--sky-hills)'
const gold = '#ffda8a',
  ink = '#172f38',
  far = 'var(--sky-mountain)'
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export default function Lake({ seed }: { seed: number }) {
  return (
    <>
      <path fill={far} d="M0 90Q162 97 211 139T425 127T630 90V270H0Z" />
      <path fill="#63919a" d="M0 177h630v98H0Z" />
      {series(88).map((i) => {
        const x = 60 + i * 6,
          s =
            (Math.abs(x - 315) / 220) ** 2 * (1 + ((seed + i * 31) % 26) / 14) +
            0.27
        return (
          <g
            key={i}
            transform={`translate(${x} 179) scale(${s})`}
            fill={i % 3 ? ink : near}
          >
            <path d="M0-50L-8-27h4L-12-15h5L-16 1h32L7-15h5L4-27h4Z" />
            <path opacity=".36" d="M-12 1L0 34L12 1" />
          </g>
        )
      })}
      {series(15).map((i) => (
        <path
          key={i}
          stroke="#dfedd9"
          opacity=".55"
          d={`M${130 + ((i * 71) % 330)} ${182 + i * 5}h${i * 4 + 9}`}
        />
      ))}
      <path fill={ink} d="M45 264v-62l194 32 45 30Zm530 0v-65l-168 41-37 24" />
      <path fill="#994f35" d="M175 216v-31l25-22 33 22v34Z" />
      <path stroke={ink} strokeWidth="7" d="M167 190l33-28 40 26" fill="none" />
      <path fill={gold} d="M185 190h11v12h-11zm22 0h11v12h-11Z" />
    </>
  )
}
