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

export default function Mountains() {
  return (
    <>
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
    </>
  )
}
