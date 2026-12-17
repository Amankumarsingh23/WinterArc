import type { DestinationId } from './destinations'

function Cabin({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}>
      <path
        d="M-35 0v-26h51v26Zm51 0v-26l21-10v26Z"
        fill="#805b43"
        stroke="#31282c"
        strokeWidth="1.6"
      />
      <path
        d="m-42-24 28-30 36 27 19-9-33-28-22 10"
        fill="#d5deda"
        stroke="#293744"
        strokeWidth="2"
      />
      <path d="M-24-19h9v10h-9Zm24 0h9v10H0Z" fill="#f2c187" />
      <path d="M-8 0v-17h7V0" fill="#4c3d37" />
    </g>
  )
}

export function WorldArtwork({ id }: { id: DestinationId }) {
  const scenes = {
    admin: () => <><rect width="240" height="140" fill="#efe6d2"/><path d="M0 116H240V140H0Z" fill="#6b4a32"/><rect x="28" y="34" width="86" height="80" rx="3" fill="#8a6446"/><path d="M34 44H108V64H34ZM34 70H108V90H34ZM34 96H108V110H34Z" fill="#a47a55"/><path d="M62 52H80M62 78H80M62 101H80" stroke="#d9b35d" strokeWidth="4" strokeLinecap="round"/><rect x="128" y="44" width="52" height="68" rx="2" fill="#fffaf0" stroke="#3f5468" strokeWidth="3"/><path d="M136 58H172M136 68H168M136 78H172M136 88H160" stroke="#3f5468" strokeWidth="3"/><path d="M188 112V60L206 52V112Z" fill="#6f7d4f"/><circle cx="197" cy="38" r="12" fill="#d9b35d"/></>,
    circle: () => <><rect width="240" height="140" fill="#f4ead8"/><path d="M0 112H240V140H0Z" fill="#8a5a3c"/><rect x="34" y="30" width="58" height="72" rx="3" fill="#fffaf0" stroke="#7a4a2e" strokeWidth="4"/><circle cx="63" cy="58" r="12" fill="#c98b7a"/><path d="M45 92Q63 70 81 92Z" fill="#c98b7a"/><rect x="104" y="40" width="48" height="62" rx="3" fill="#fffaf0" stroke="#7a4a2e" strokeWidth="4"/><circle cx="128" cy="64" r="10" fill="#8fa58a"/><path d="M114 94Q128 76 142 94Z" fill="#8fa58a"/><rect x="164" y="24" width="46" height="78" rx="3" fill="#fffaf0" stroke="#7a4a2e" strokeWidth="4"/><circle cx="187" cy="52" r="11" fill="#c06a45"/><path d="M172 92Q187 70 202 92Z" fill="#c06a45"/><path d="M120 18c-6-8-18-2-12 7l12 10 12-10c6-9-6-15-12-7Z" fill="#c06a45"/></>,
    career:()=> <><rect width="240" height="140" fill="#172e40"/><path fill="#dcaf76" d="M30 115h180v6H30zM50 34h22v78H50zM77 22h30v90H77zM121 41l22-6 20 71-22 6z"/><path stroke="#fff5de" strokeWidth="4" d="M53 50h16m12-9h22m24 14 16-4"/></>,
    money: () => <><rect width="240" height="140" fill="#1f3d34"/><circle cx="176" cy="44" r="26" fill="#c9a454"/><path d="M0 112Q60 92 120 104T240 96V140H0Z" fill="#2f5a4a"/><rect x="44" y="40" width="92" height="66" rx="3" fill="#f6f0df"/><path d="M90 40V106M52 54H82M52 66H82M52 78H76M98 54H128M98 66H124M98 78H128" stroke="#25405a" strokeWidth="3"/><g fill="#c9a454" stroke="#7d6328" strokeWidth="2"><ellipse cx="170" cy="112" rx="18" ry="6"/><ellipse cx="170" cy="104" rx="18" ry="6"/><ellipse cx="170" cy="96" rx="18" ry="6"/></g><path d="M182 70L196 48l8 6-14 22" fill="#f6f0df"/></>,
    playground: () => <><rect width="240" height="140" fill="#463954"/><circle cx="116" cy="75" r="57" fill="#f1bd59"/><path d="M0 113H240V140H0M66 44L125 54V123L66 113ZM125 54L183 41V110L125 123Z" fill="#fff0cd"/><path d="M125 54V123M83 83Q94 55 109 94T160 66" stroke="#ad4e34" fill="none" strokeWidth="4"/><path d="M150 85L192 15L201 21L159 91L146 100Z" fill="#e27648"/></>,
    explorer: () => <><rect width="240" height="140" fill="#185767"/><path d="M0 97 Q60 54 123 85T240 59V140H0" fill="#80ae92"/><circle cx="158" cy="62" r="44" fill="#ffdfad"/><path d="M175 24L146 57l-5 43 30-34Z" fill="#ad462d"/><path d="M10 90 Q55 10 104 80T220 54" fill="none" stroke="#faf2da" strokeWidth="3" strokeDasharray="5 6"/></>,
    'before-30': () => <><circle cx='120' cy='47' r='30' fill='#de935e'/><path d='M0 100L85 32l42 49 47-33 66 53v39H0Z' fill='#286360'/><path d='M55 56l30-24 20 24-19-8-8 10-5-7Z' fill='#fff3cb'/></>,
    'life-calendar': () => (
      <>
        <rect width="480" height="120" fill="#28343d" />
        <g fill="none" stroke="#b39a70">
          <circle cx="240" cy="60" r="30" />
          <circle cx="240" cy="60" r="48" />
          <ellipse cx="240" cy="60" rx="115" ry="23" />
        </g>
        <circle cx="240" cy="60" r="16" fill="#efe6d4" />
        <circle cx="356" cy="60" r="6" fill="#899b84" />
        <path d="M95 31h18m-9-9v18M384 84h16m-8-8v16" stroke="#efe6d4" />
      </>
    ),
    winter: () => (
      <>
        <rect width="480" height="120" fill="#344b60" />
        <circle cx="320" cy="33" r="15" fill="#f2d6a6" />
        <path
          d="M0 83 76 49l26 14 59-33 42 26 28-15 46 30 49-21 24 17 52-32 78 45v40H0Z"
          fill="#688498"
        />
        <path
          d="m117 55 44-25 42 26-29-9-13-7-27 17Zm255 0 30-20 33 19-35-10Z"
          fill="#adbec5"
        />
        <path d="M0 91q94-23 165 1t122 0q78-14 193-9v37H0Z" fill="#bccfcf" />
        <path
          d="M0 103q112-11 162 2 108 14 182-13t136 6v22H0Z"
          fill="#a3bdc4"
        />
        <path
          d="M204 113q30-11 38-22t30-9"
          fill="none"
          stroke="#e3e7dd"
          strokeWidth="3"
        />
        <Cabin x={222} y={98} scale={0.88} />
        <path
          d="M110 100l16-35 15 35Zm35-5 11-26 10 26Zm148 5 16-36 14 36Zm43-7 11-26 11 26Z"
          fill="#315559"
        />
        <path
          d="M66 30h3m43-12h3m78 8h3m95 7h3m72-13h3m56 18h3"
          stroke="#e9e3d3"
          strokeWidth="2"
        />
      </>
    ),
    library: () => (
      <>
        <rect width="240" height="120" fill="#32362b" />
        <path
          d="M14 15h133v97H14Z"
          fill="#463726"
          stroke="#ad8758"
          strokeWidth="2"
        />
        <path d="M14 55h133M14 96h133" stroke="#c49a6b" strokeWidth="3" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path
            key={i}
            d={
              'M' +
              (22 + i * 17) +
              ' ' +
              (29 + (i % 3) * 4) +
              'v24h11V29Zm0 41v24h11V70Z'
            }
            fill={['#a46d57', '#c0a574', '#698579', '#819581'][i % 4]}
          />
        ))}
        <path d="M160 83h65m-31-2V48" stroke="#e6c884" strokeWidth="3" />
        <path d="m182 32-13 19h49l-12-19Z" fill="#e7c58b" />
        <path d="m169 53-17 30h85l-19-30" fill="#e7c58b" opacity=".14" />
      </>
    ),
    memories: () => (
      <>
        <rect width="240" height="120" fill="#53403a" />
        <path
          d="M14 99h215m-200-11 193-60M20 51l168 54"
          stroke="#947055"
          opacity=".55"
        />
        {[
          [51, 26, -12],
          [103, 29, 11],
          [150, 35, -10],
        ].map(([x, y, r], i) => (
          <g
            key={x}
            transform={'translate(' + x + ' ' + y + ') rotate(' + r + ')'}
          >
            <rect width="56" height="68" rx="2" fill="#ecd9b4" />
            <rect
              x="5"
              y="5"
              width="46"
              height="44"
              fill={i === 1 ? '#798981' : '#a47d72'}
            />
            <circle cx="35" cy="17" r="7" fill="#e9c591" />
            <path d="M5 42 18 21l13 15 11-9 9 7v15H5Z" fill="#536668" />
            <path d="M14 57h27" stroke="#9b7963" />
          </g>
        ))}
      </>
    ),
    cinema: () => (
      <>
        <rect width="240" height="120" fill="#4b3033" />
        <path
          d="M0 21h240m0 74H0"
          stroke="#765251"
          strokeWidth="10"
          strokeDasharray="7 6"
        />
        <path
          d="m49 43 115-15 11 13a10 9 0 0 0 3 22l-1 15-115 15-3-12a11 9 0 0 0-4-24Z"
          fill="#d6a16d"
        />
        <path d="m145 37 6 44" stroke="#714632" strokeDasharray="4 4" />
        <path d="m92 50 29 12-25 16Z" fill="#7c4442" />
        <circle cx="198" cy="79" r="15" fill="none" stroke="#d4aa78" />
        <circle cx="198" cy="79" r="4" fill="#d4aa78" />
      </>
    ),
    skills: () => (
      <>
        <rect width="240" height="120" fill="#29344c" />
        <ellipse
          cx="123"
          cy="65"
          rx="82"
          ry="34"
          fill="none"
          stroke="#566781"
          transform="rotate(-16 123 65)"
        />
        <path
          d="m41 84 37-51 37 34 26-37 53 28-16 30-43 3-20-24-37-34"
          fill="none"
          stroke="#a58f6b"
          strokeWidth="1.3"
        />
        {[
          [41, 84],
          [78, 33],
          [115, 67],
          [141, 30],
          [194, 58],
          [178, 88],
          [135, 91],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3.2" fill="#edd3a0" />
        ))}
        <path
          d="M22 47h3m188-12h3m8 55h3m-162 14h3m87-85h3"
          stroke="#f5dfb3"
          strokeWidth="1.7"
        />
      </>
    ),
    letters: () => (
      <>
        <rect width="240" height="120" fill="#574037" />
        <path d="M55 28 174 20l8 69-120 8Z" fill="#bd966d" />
        <path
          d="m49 33 130 6-4 56-130-6Z"
          fill="#e1c49a"
          stroke="#8c654f"
          strokeWidth="1.5"
        />
        <path
          d="m49 33 63 41 67-35M45 89l49-29m81 35-49-32"
          fill="none"
          stroke="#9f785c"
          strokeWidth="1.3"
        />
        <circle cx="112" cy="72" r="10" fill="#9c514d" />
        <path d="m112 66 2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#d49a70" />
      </>
    ),
    village: () => (
      <>
        <rect width="240" height="120" fill="#485e63" />
        <path d="M0 53q46-14 109 3t131-9v73H0Z" fill="#a2b6b3" />
        <path
          d="M97 120q68-21 39-36t45-21"
          fill="none"
          stroke="#738c88"
          strokeWidth="7"
        />
        <Cabin x={62} y={86} scale={0.75} />
        <Cabin x={126} y={68} scale={0.6} />
        <Cabin x={183} y={101} scale={0.78} />
        <path d="m20 96 10-25 10 25Zm190-30 11-25 11 25Z" fill="#41675b" />
      </>
    ),
    life: () => (
      <>
        <rect width="240" height="120" fill="#dbc6a3" />
        <rect x="33" y="23" width="174" height="79" rx="4" fill="#514132" />
        <path d="M41 31c26-5 52-4 79 6v54c-29-10-52-10-79-6zm158 0c-26-5-52-4-79 6v54c29-10 52-10 79-6z" fill="#f0e7d6" stroke="#a28b69" />
        <path d="M56 48h49m-49 11h44m-44 11h47m29-22h50m-50 12h39m-39 11h45" stroke="#a28b69" strokeWidth="2" />
        <path d="M120 37v36l7-5 6 5V34" fill="#854d43" />
      </>
    ),
    brain: () => (
      <>
        <rect width="240" height="120" fill="#d7c6a6" />
        <rect x="24" y="18" width="192" height="84" fill="#4c4034" />
        <path d="M34 59h172m-172 34h172" stroke="#bc9a62" strokeWidth="2" />
        <path d="M42 57V29h14v28m7 0V36h17v21m9 0V25h17v32m30 34V67h20v24m10 0V73h26v18" fill="#778568" stroke="#f1e9d9" />
        <path d="M133 31h56v20h-56zm-90 38h65v17H43z" fill="#f1e9d9" />
      </>
    ),
    press: () => (
      <>
        <rect width="240" height="120" fill="#dec7a0" />
        <path d="M55 99h131M66 91h109V77H66zm7-20h96V45H73zm-9-32h114l-20-15H84Z" fill="none" stroke="#773f3b" strokeWidth="3" />
        <path d="M89 49v17m20-17v17m22-17v17m20-17v17m-62 15v8m20-8v8m22-8v8m20-8v8" stroke="#786c59" strokeWidth="3" />
      </>
    ),
    arcs: () => (
      <>
        <rect width="240" height="120" fill="#d4c29a" />
        <path d="M0 87 61 54l31 16 38-41 50 57 35-25 25 20v39H0Z" fill="#7c9072" />
        <path d="M143 118q-60-24-32-42t19-30" fill="none" stroke="#efe1bd" strokeWidth="3" strokeDasharray="5 4" />
        <path d="M180 27v63m0-61h41l-9 9 9 10h-41" fill="#a76046" stroke="#6f5240" />
      </>
    ),
    dsa: () => (
      <>
        <rect width="240" height="120" fill="#313a40" />
        <rect
          x="37"
          y="22"
          width="155"
          height="71"
          rx="7"
          fill="#19272a"
          stroke="#91a6a0"
          strokeWidth="2"
        />
        <path
          d="m65 42-11 10 11 9m20-23-7 25m18-21 11 10-11 9m23-18h37m-37 12h47m-91 21h66"
          fill="none"
          stroke="#c5b486"
          strokeWidth="2"
        />
        <path
          d="M102 93v10H75m27 0h39m53-15 19 6 8 13h-38Z"
          fill="none"
          stroke="#91a6a0"
          strokeWidth="2"
        />
      </>
    ),
    body: () => (
      <>
        <rect width="240" height="120" fill="#35443b" />
        <path d="M0 92q63-25 120-5t120-12v45H0Z" fill="#4f6758" />
        <path
          d="M32 70h28l15-15 19 26 21-35 17 24h62"
          fill="none"
          stroke="#e0bc88"
          strokeWidth="2.4"
        />
        <path
          d="M173 98q-5-31 16-61m-10 36q-24-16-20-35 16 1 23 24m3-10q3-20 24-25-5 19-23 27"
          fill="#8ea485"
          stroke="#718d78"
          strokeWidth="1.2"
        />
      </>
    ),
    timeline: () => (
      <>
        <rect width="240" height="120" fill="#49392d" />
        <path
          d="M27 29q41-17 87 4 51-21 99-1l-1 66q-43-18-98 0-49-19-87-1Z"
          fill="#d5b489"
          stroke="#74543d"
          strokeWidth="2"
        />
        <path
          d="M114 33v65M43 51l54 3m-54 12 54 3m-54 13 42 3m44-37 53-4m-53 19 58-4m-58 19 43-3"
          stroke="#8b674e"
          fill="none"
        />
        <path d="m193 21 7 3-18 73-6 6-1-8Z" fill="#745b3c" />
      </>
    ),
  }
  return (
    <svg
      className="world-art"
      viewBox={id === 'winter' ? '0 0 480 120' : '0 0 240 120'}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {scenes[id]()}
    </svg>
  )
}
