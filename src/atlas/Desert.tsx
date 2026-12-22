const gold = '#ffda8a',
  ink = '#172f38'
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export default function Desert({ seed }: { seed: number }) {
  return (
    <>
      <path fill="#d99860" d="M0 192Q144 91 315 177T640 130V270H0Z" />
      <path fill="#af6145" d="M45 199Q214 139 360 215T610 175V275H45Z" />
      <path
        fill="#f0b76a"
        d="M0 238C201 293 305 108 580 140Q479 167 321 270H0Z"
      />
      <path fill="#8f4737" d="M570 140Q423 175 310 272H590Z" />
      <path fill="#573444" d="M0 185Q165 184 351 270H0Z" />
      {series(8).map((i) => (
        <path
          key={i}
          fill="none"
          opacity=".53"
          stroke={gold}
          d={`M70 ${198 + i * 9}q85 -3 225 74`}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          fill={ink}
          transform={`translate(${334 + (seed % 18) + i * 36} ${182 - i * 12}) scale(.72)`}
        >
          <path d="M0 0l2-18q0-10 10-8q6-17 14-4q11 9 10-15l10 1-1 5-5-1q2 21-9 24L30 0h-3l-3-14H9L3 0Z" />
        </g>
      ))}
    </>
  )
}
