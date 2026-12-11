const colors = ['#a5bdd9', '#a99acb', '#dcc18c']
export function HeroMap({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 580 265" aria-hidden="true">
      <g fill="none" stroke="#647397">
        <ellipse
          cx="301"
          cy="130"
          rx="250"
          ry="100"
          transform="rotate(-8 301 130)"
        />
        <ellipse
          cx="301"
          cy="130"
          rx="198"
          ry="73"
          transform="rotate(11 301 130)"
        />
        <path
          stroke="#a5bdd9"
          d="M46 182 143 97 229 140 291 69 354 100 456 49 525 115 436 175 365 197 229 140 164 220Z"
        />
      </g>
      {Array.from({ length: 43 }, (_, i) => (
        <circle
          key={i}
          cx={12 + ((i * 83) % 550)}
          cy={12 + ((i * i * 23) % 238)}
          r={i % 6 === 0 ? 1.7 : 0.8}
          fill={colors[i % 3]}
          opacity={0.65}
        />
      ))}
      {[
        [46, 182],
        [143, 97],
        [229, 140],
        [291, 69],
        [354, 100],
        [456, 49],
        [525, 115],
        [436, 175],
        [365, 197],
        [164, 220],
      ].map(([x, y], i) => (
        <g key={x}>
          <circle
            cx={x}
            cy={y}
            r="8"
            fill="none"
            stroke={colors[i % 3]}
            opacity=".5"
          />
          <circle cx={x} cy={y} r="3.5" fill={colors[i % 3]} />
        </g>
      ))}
    </svg>
  )
}
