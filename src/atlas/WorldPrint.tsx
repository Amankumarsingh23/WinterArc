import type { DestinationId } from './destinations'
import { editions, composition } from './world-scenes'
import type { ReactNode } from 'react'
const row = (n: number, draw: (i: number) => ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>)
export default function WorldPrint({
  world,
  plan,
}: {
  world: DestinationId
  plan: ReturnType<typeof composition>
}) {
  const { seed, edition: e, flip, accent } = plan
  const colors = editions[world][0].split(' ').map((c) => '#' + c)
  const [a, b, c, d] = colors
  const vary = (i: number, n: number) =>
    (Math.imul((i + seed) ^ ((i + seed) >>> 7), 0x85ebca6b) >>> 7) % n
  const paint = (i: number) => colors[1 + vary(i, 3)]
  const line = (path: string, color = d, width = 1) => (
    <path d={path} fill="none" stroke={color} strokeWidth={width} />
  )
  const disc = (x: number, y: number, r: number, color = d) => (
    <circle cx={x} cy={y} r={r} fill={color} />
  )
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    r = 0,
  ) => <rect x={x} y={y} width={w} height={h} fill={color} rx={r} />
  const stars = row(39, (i) =>
    disc(vary(i, 400), vary(i + 40, 126), i % 5 ? 0.8 : 1.7),
  )
  const ridge = (
    <>
      <path fill={b} d="M0 117L82 39L156 104L252 26L400 124V205H0Z" />
      <path
        fill={c}
        d="M36 83L82 39L117 70L87 59L71 74L65 65ZM190 76L252 26L315 68L260 50L239 61L231 49Z"
      />
    </>
  )
  function scene() {
    switch (world) {
      case 'winter':
        return (
          <>
            {stars}
            {disc(110 + e * 83, 54, 27 + accent * 3)}
            {e === 1 &&
              row(8, (i) =>
                line('M0 ' + i * 6 + 'q100 86 200 20t200 35', c, 2),
              )}
            {ridge}
            <path fill={c} d="M0 142Q143 94 255 149T400 123V210H0" />
          </>
        )
      case 'library':
        return (
          <>
            {row(2, (j) => (
              <g transform={`translate(0 ${94 + j * 93})`}>
                {box(0, 0, 400, 7, b)}
                {line('M0 0H400')}
                {row(17, (i) => {
                  const h = 43 + vary(i + 17 * j, 39)
                  return (
                    <g
                      transform={`translate(${i * 24 + 1} 0) rotate(${(i + e) % 7 === 0 ? -8 : 0})`}
                    >
                      {box(0, -h, 21, h, paint(i + 17 * j), 3)}
                      {line(
                        `M2 -6H19M2 -10H19M2 ${6 - h}H19M2 ${11 - h}H19`,
                        a,
                      )}
                      {disc(10, -h / 2, 3, a)}
                      {line(`M10 ${-h / 2 - 7}l5 7-5 7-5-7Z`, a)}
                    </g>
                  )
                })}
              </g>
            ))}
            {e === 0 ? (
              <g transform={`translate(${accent * 24} 0)`}>
                {box(100, 9, 127, 177, a, 6)}
                {row(5, (i) => (
                  <g
                    transform={`translate(112 ${32 + i * 31}) rotate(${i % 2 ? 3 : -3})`}
                  >
                    {box(0, 0, 102, 24, paint(i), 4)}
                    {line('M10 1V23M16 1V23M86 1V23M92 1V23M27 12H74', a, 2)}
                  </g>
                ))}
              </g>
            ) : e === 1 ? (
              <g transform={`translate(${90 + accent * 34} 0) skewX(-13)`}>
                {line('M0 5V200M78 5V200', a, 14)}
                {line('M0 5V200M78 5V200', c, 8)}
                {row(7, (i) => line(`M0 ${18 + i * 28}h78`, d, 6))}
              </g>
            ) : (
              <>
                {box(121 + e * 10, 8, 112, 179, a, 52)}
                {row(7, (i) => (
                  <g
                    transform={`translate(${177 + e * 10} 164) rotate(${(i - 3) * 15})`}
                  >
                    {line('M0 0V-76', c, 2)}
                    <path d="M0-55Q-27-81 0-103Q23-81 0-55" fill={paint(i)} />
                    {line('M0-55V-94', a)}
                  </g>
                ))}
                {box(141 + e * 10, 149, 72, 38, b, 10)}
                {line(`M${143 + e * 10} 155h68`, d, 3)}
              </>
            )}
          </>
        )
      case 'cinema':
        return (
          <>
            {box(49, 21, 302, 124, d, 5)}
            {box(55, 27, 290, 112, e === 1 ? a : c)}
            {disc(126 + e * 69, 68, 29, d)}
            {e === 1 && stars}
            {e === 2 ? (
              <>
                <path
                  fill={b}
                  d="M55 127L139 55L211 112L268 70L345 128V139H55Z"
                />
                <path d="M98 89L139 55L171 80L135 70Z" fill={d} />
              </>
            ) : e === 1 ? (
              <>
                {disc(207, 62, 26, a)}
                {line('M60 109Q98 97 142 114T259 115T342 118M60 128H340', c, 4)}
                <path
                  fill={d}
                  d="M151 111L179 66V111ZM184 79V111H203ZM145 115H212L203 123H153Z"
                />
              </>
            ) : (
              row(19, (i) => {
                const h = vary(i, 54) + 12
                return (
                  <g>
                    {box(55 + i * 15, 139 - h, 16, h, b)}
                    {box(59 + i * 15, 145 - h, 4, 6, d)}
                  </g>
                )
              })
            )}
            {row(2, (i) => (
              <g transform={i ? 'translate(400) scale(-1 1)' : ''}>
                <path d="M0 0H141Q118 62 50 101L82 163H0Z" fill={b} />
                {row(5, (j) =>
                  line(
                    `M${27 + j * 23} 0Q${23 + j * 21} 54 30 103L${27 + j * 11} 158`,
                    c,
                  ),
                )}
                {line('M0 104L53 99', d, 5)}
              </g>
            ))}
            {row(3, (j) =>
              row(11, (i) => (
                <g>
                  {box(
                    i * 40 - 16 + (j % 2) * 20,
                    151 + 18 * j,
                    38,
                    35,
                    j % 2 ? b : a,
                    10,
                  )}
                  {line(
                    `M${i * 40 - 11 + (j % 2) * 20} ${159 + j * 18}q14-9 28 0`,
                    c,
                  )}
                </g>
              )),
            )}
            {row(20, (i) => disc(i * 21, 10, 3))}
          </>
        )
      case 'memories':
        return (
          <>
            {line('M0 15Q200 80 400 15', d, 2)}
            {row(3, (i) => (
              <g
                transform={`translate(${19 + i * 126} ${i === 1 ? 47 : 30}) rotate(${vary(i, 17) - 8} 54 62)`}
              >
                {box(0, 0, 109, 136, d)}
                {box(7, 7, 95, 104, paint(i) === d ? b : paint(i))}
                {disc(33 + vary(i, 41), 38, 16, d)}
                <path
                  fill={a}
                  d={
                    [
                      'M7 96L42 50L70 80L97 55L102 111H7Z',
                      'M7 75Q55 112 102 66V111H7Z',
                      'M7 111V85H32V54H56V78H78V44H95V90H102V111Z',
                    ][(i + e) % 3]
                  }
                />
                {box(49, -12, 10, 28, c, 2)}
              </g>
            ))}
          </>
        )
      case 'skills':
        return (
          <>
            {stars}
            {row(7, (i) => (
              <ellipse
                cx="200"
                cy="100"
                rx={52 + i * 21}
                ry={21 + i * 7}
                transform={`rotate(${e === 0 ? i * 12 - 42 : e === 1 ? -19 : 18} 200 100)`}
                stroke={i % 2 ? b : c}
                fill="none"
              />
            ))}
            {disc(200, 100, 26)}
            {row(11, (i) =>
              disc(
                200 + Math.cos(i + accent) * (58 + i * 10),
                100 + Math.sin(i + accent) * 62,
                4 + (i % 5),
                paint(i),
              ),
            )}
          </>
        )
      case 'letters':
        return (
          <>
            {row(6, (i) => (
              <g
                transform={`translate(${14 + i * 51} ${i % 2 ? 36 : 82}) rotate(${vary(i, 27) - 13} 59 38)`}
              >
                {box(0, 0, 118, 77, paint(i), 3)}
                {line('M0 0L59 43L118 0M0 77L43 32M118 77L75 32', a, 2)}
              </g>
            ))}
            <g transform={`translate(${99 + e * 19} 39) rotate(-6 90 62)`}>
              {box(0, 0, 176, 123, d, 4)}
              <rect
                x="6"
                y="6"
                width="164"
                height="111"
                fill="none"
                stroke={b}
                strokeWidth="5"
                strokeDasharray="9 6"
              />
              {line('M9 10L88 73L168 10M9 114L65 56M167 114L111 56', b, 2)}
              {disc(88, 73, 20, b)}
              {line('M88 59L92 69L102 73L92 77L88 87L84 77L74 73L84 69Z')}
            </g>
          </>
        )
      case 'village':
        return (
          <>
            {stars}
            {disc(74 + e * 110, 44, 21)}
            {row(3, (j) => (
              <g transform={`translate(0 ${93 + j * 54})`}>
                <path d="M0 0Q170-41 400 0V80H0Z" fill={j === 1 ? c : b} />
                {row(6, (i) => (
                  <g
                    transform={`translate(${i * 78 - 20 + (j % 2) * 30} ${-vary(i + j, 22)})`}
                  >
                    {box(0, -22, 52, 40, a)}
                    <path d="M-8-22L26-50L60-22Z" fill={d} />
                    {box(6, -12, 11, 13, c)}
                    {box(26, -12, 13, 30, paint(i))}
                  </g>
                ))}
              </g>
            ))}
          </>
        )
      case 'arcs':
        return (
          <>
            {disc(200, 81, 46, c)}
            {row(3 + e, (i) => (
              <g
                transform={`translate(200 200) scale(${1 - i * 0.14} ${1 - i * 0.13})`}
              >
                <path
                  d="M-167 0V-52A167 151 0 0 1 167-52V0H141V-52A141 130 0 0 0-141-52V0Z"
                  fill={i % 2 ? b : a}
                />
                {line('M-146 0V-52A146 135 0 0 1 146-52V0', d, 2)}
                {line('M-162 0V-52A162 150 0 0 1 162-52V0', c)}
              </g>
            ))}
            {row(6, (i) => line(`M200 147L${i * 80} 200`, c))}
          </>
        )
      case 'dsa':
      case 'brain':
        if (world === 'brain')
          return (
            <>
              {row(12, (i) => {
                const x = 56 + (i % 4) * 96,
                  y = 40 + Math.floor(i / 4) * 60
                return (
                  <g>
                    {line(`M200 100Q${x} ${100 + e * 16} ${x} ${y}`, c, 2)}
                    <g transform={`rotate(${vary(i, 25) - 12} ${x} ${y})`}>
                      {box(x - 30, y - 20, 60, 40, paint(i), 3)}
                      {line(`M${x - 21} ${y - 9}h42m-42 8h31m-31 8h37`, a, 2)}
                      {disc(x, y - 16, 3, a)}
                    </g>
                  </g>
                )
              })}
              {disc(200, 100, 24, c)}
              {disc(200, 100, 19, a)}
              {disc(200, 100, 9, d)}
            </>
          )
        return (
          <>
            {row(15, (i) => {
              const pos = (j: number) => {
                const k = Math.floor(Math.log2(j + 1))
                return [((j + 1.5 - 2 ** k) * 400) / 2 ** k, 26 + 49 * k]
              }
              const [x, y] = pos(i),
                [px, py] = pos(Math.max(0, Math.floor((i - 1) / 2)))
              return (
                <g>
                  {line(`M${px} ${py}L${x} ${y}`, c, 2)}
                  {e > 0 &&
                    i > 2 &&
                    i % (4 - e) === 0 &&
                    line(`M${x} ${y}Q200 60 ${pos(i - 1).join(' ')}`, b, 2)}
                  <>
                    {disc(x, y, 15, paint(i))}
                    {disc(x, y, 9, a)}
                    {disc(x, y, 4, d)}
                  </>
                </g>
              )
            })}
          </>
        )
      case 'body':
        return (
          <>
            {row(13, (i) => (
              <g
                transform={`translate(${i * 33} 204) rotate(${vary(i, 32) - 16}) scale(${0.5 + vary(i + 2, 49) / 100})`}
              >
                {line('M0 0Q-23-94 0-164', c, 3)}
                {row(8, (j) => (
                  <path
                    transform={`translate(-10 ${-18 - j * 16}) scale(${j % 2 ? 1 : -1} 1)`}
                    d="M0 0Q22-40 44-34Q39-3 0 0"
                    fill={j % 3 ? b : c}
                  />
                ))}
                {e !== 0 &&
                  row(e === 1 ? 8 : 4, (j) => (
                    <ellipse
                      cy="-181"
                      rx="7"
                      ry="13"
                      transform={`rotate(${j * 45} 0 -164)`}
                      fill={d}
                    />
                  ))}
                {disc(0, -164, 8, c)}
              </g>
            ))}
          </>
        )
      case 'admin':
        return (
          <>
            {row(12, (i) => (
              <g
                transform={`translate(${8 + (i % 4) * 97} ${7 + Math.floor(i / 4) * 64})`}
              >
                {box(0, 0, 92, 58, i % 3 === e ? c : b, 4)}
                {box(19, 9, 54, 25, a, 3)}
                {box(23, 13, 46, 17, d)}
                {line('M31 21H61', b)}
                {box(29, 41, 34, 7, c, 3)}
                {i === e + 4 && (
                  <>
                    {box(-3, 12, 98, 55, a, 2)}
                    {row(5, (j) => box(1, 14 + j * 6, 90, 19, paint(j), 2))}
                    {box(-3, 43, 98, 25, b, 3)}
                    {box(28, 51, 36, 6, d, 3)}
                  </>
                )}
              </g>
            ))}
          </>
        )
      case 'circle':
        return (
          <>
            {stars}
            {disc(200, 99, 89, b)}
            {row(9, (i) => (
              <g transform={`translate(200 180) rotate(${i * 16 - 64})`}>
                {line('M0 0Q-25-50 0-115', d, 4)}
                {row(4, (j) => (
                  <ellipse
                    cx={j % 2 ? 7 : -14}
                    cy={-50 - j * 18}
                    rx="14"
                    ry="7"
                    fill={paint(i + j)}
                  />
                ))}
                {disc(0, -115, 8 + vary(i, 8), e === 0 ? d : paint(i))}
              </g>
            ))}
            {line('M50 183H350', d, 5)}
          </>
        )
      case 'career':
        return (
          <>
            {row(20, (i) => line(`M${i * 20} 0V200M0 ${i * 20}H400`, b))}
            {row(8, (i) => {
              const h = 28 + vary(i, 96) + i * 5
              return (
                <g transform={`translate(${i * 50} 192)`}>
                  {box(0, -h, 43, h, a)}
                  {line(`M0 0V-${h}h43V0M5 0V-${h - 5}h33V0`, d)}
                  {row(Math.floor(h / 17), (j) =>
                    line(`M9 -${j * 17 + 9}h25`, c, 4),
                  )}
                </g>
              )
            })}
            {line(
              `M15 123L127 54L205 ${83 - e * 15}L381 12l-23 1m23-1-8 21`,
              c,
              4,
            )}
          </>
        )
      case 'money':
        return (
          <>
            {e === 0 ? (
              <>
                {disc(200, 99, 82, c)}
                {disc(200, 99, 71, a)}
                {disc(200, 99, 66, c)}
                {line(
                  'M200 150V73M200 117Q159 110 164 82Q197 80 200 117M200 97Q241 91 238 57Q202 55 200 97',
                  a,
                  7,
                )}
              </>
            ) : e === 1 ? (
              <>
                {box(87, 155, 226, 17, c)}
                {box(98, 141, 204, 10, d)}
                {row(5, (i) => box(113 + i * 39, 76, 17, 60, c))}
                <path fill={c} d="M81 68L200 13L319 68Z" />
                {disc(200, 46, 11, a)}
              </>
            ) : (
              <>
                {row(6, (i) => disc(200, 100, 98 - i * 13, i % 2 ? a : c))}
                {row(12, (i) => (
                  <g transform={`rotate(${i * 30 + accent * 8} 200 100)`}>
                    {disc(200, 14, 4)}
                    {line('M200 53V100', c, 6)}
                  </g>
                ))}
                {disc(200, 100, 18, c)}
              </>
            )}
            {row(4, (i) =>
              row(3 + vary(i, 6) + e, (j) => (
                <ellipse
                  cx={[30, 87, 313, 370][i]}
                  cy={189 - j * 10}
                  rx="28"
                  ry="8"
                  fill={c}
                  stroke={a}
                  strokeWidth="2"
                />
              )),
            )}
          </>
        )
      case 'playground':
        return (
          <>
            {row(13, (i) => (
              <g
                transform={`translate(${vary(i, 395)} ${vary(i + 13, 195)}) rotate(${vary(i, 180)})`}
              >
                {i % 2
                  ? disc(0, 0, 17 + vary(i, 34), paint(i))
                  : box(-40, -22, 90, 48, paint(i), 5)}
              </g>
            ))}
            {row(3, (i) => (
              <g
                transform={`translate(${63 + i * 135} 103) rotate(${i * 12 - 12})`}
              >
                {box(-58, -76, 116, 152, d)}
                {box(-50, -68, 100, 136, a)}
                {disc(0, -24, 33, paint(i + e))}
                <path
                  d={
                    e === 0
                      ? 'M-50 40Q0-42 50 20V68H-50Z'
                      : e === 1
                        ? 'M-50 68L0-40L50 68Z'
                        : 'M-50-15Q23 92 50-42V68H-50Z'
                  }
                  fill={c}
                />
                {line('M-50 43Q-20 60 0 16T50 20', b, 7)}
              </g>
            ))}
          </>
        )
      case 'explorer':
        return (
          <>
            {row(8, (i) => (
              <g
                transform={`translate(${vary(i, 405)} ${vary(i + 12, 190)}) rotate(${vary(i, 110)})`}
              >
                <path
                  d="M-73 0Q-38-49 3-29T60-4Q52 37 17 23T-73 0Z"
                  fill={b}
                  stroke={c}
                  strokeWidth="4"
                />
              </g>
            ))}
            <path
              d={
                [
                  'M15 87Q158-64 215 110T385 45',
                  'M15 152Q206 196 162 76T385 45',
                  'M15 39Q227 213 261 111T385 45',
                ][e]
              }
              fill="none"
              stroke={d}
              strokeDasharray="6 6"
              strokeWidth="3"
            />
            {disc(385, 45, 8)}
            <path
              d="M135 140L164 63L175 140ZM179 93L211 140H179ZM128 147H219L201 161H145Z"
              fill={d}
            />
          </>
        )
      case 'before-30':
        return (
          <>
            {disc(302, 57, 44)}
            {row(8, (i) => disc(i * 57, 202, 28 + vary(i, 40), b))}
            {row(e + 3, (i) => (
              <g
                transform={`translate(${62 + i * 71} ${63 + vary(i, 48)}) scale(${0.5 + vary(i, 60) / 100})`}
              >
                {[1, 0.68, 0.33].map((s, j) => (
                  <path
                    key={s}
                    transform={`scale(${s} 1)`}
                    d="M-12 42C-132-98 132-98 12 42Z"
                    fill={[a, c, b][j]}
                  />
                ))}
                {line('M-12 42L-8 55H8L12 42')}
                {box(-9, 54, 18, 13, a)}
              </g>
            ))}
          </>
        )
      case 'life-calendar':
        return (
          <>
            {stars}
            {row(12, (i) => (
              <g transform={`rotate(${30 * i + accent * 5} 200 100)`}>
                {disc(200, 16, 10, c)}
                {disc(200 + ((i % 7) - 3) * 3, 16, 8, a)}
                {line('M200 32V48', d, 2)}
              </g>
            ))}
            {disc(200, 100, 46, d)}
            {e > 0 && disc(201 + e * 12, 100, 41, b)}
            {row(8, (i) => (
              <ellipse
                key={i}
                cx="200"
                cy="100"
                rx={110 + i * 14}
                ry={46 + i * 4}
                stroke={b}
                fill="none"
              />
            ))}
          </>
        )
      case 'life':
        return (
          <>
            {row(6, (i) => (
              <path
                key={i}
                transform={`translate(0 ${12 - i * 3})`}
                d="M22 39Q106 7 200 44Q292 7 378 39V172Q289 153 200 182Q107 153 22 172Z"
                fill={d}
                stroke={b}
              />
            ))}
            {line('M200 41V179', b, 3)}
            {row(9, (i) =>
              line(
                `M44 ${62 + i * 10}q60 -12 136 5M222 ${67 + i * 10}q60-17 136-5`,
                b,
              ),
            )}
            {box(57 + e * 44, 28, 17, 156, b)}
            {disc(294, 101, 44, c)}
            {disc(294, 101, 37, a)}
            {disc(294, 101, 16, d)}
          </>
        )
      case 'press':
        return (
          <>
            {row(3, (i) => (
              <g
                transform={`translate(${12 + i * 119} ${30 + vary(i, 18)}) rotate(${(i - 1) * 10} 70 80)`}
              >
                {box(0, 0, 144, 163, d)}
                {box(8, 9, 128, 18, a)}
                {line('M9 32H135', b, 3)}
                {row(14, (j) => line(`M8 ${41 + j * 8}h58m9 0h60`, a, 2))}
                {box(7 + (i === e ? 65 : 0), 38, 64, 61, b)}
                {disc(39 + (i === e ? 65 : 0), 68, 18, d)}
              </g>
            ))}
          </>
        )
      case 'timeline':
        return (
          <>
            {row(15, (i) =>
              line(
                `M-12 ${i * 12}Q100 ${-90 + i * 14} 204 ${i * 11}T420 ${30 + i * 12}`,
                b,
                2,
              ),
            )}
            <path
              d={`M-10 110C86 ${e * 24 - 21} 136 92 207 119S349 206 420 50`}
              stroke={c}
              fill="none"
              strokeWidth="27"
            />
            {row(7, (i) => {
              const x = [30, 82, 142, 207, 268, 323, 382][i],
                y = [72 + e * 8, 51 + e * 8, 82 + e * 5, 119, 146, 150, 110][i]
              return (
                <g>
                  {line(`M${x} ${y}v-43h24l-9 7 9 7H${x}`, d, 2)}
                  {disc(x, y, 9, a)}
                  {disc(x, y, 4)}
                </g>
              )
            })}
          </>
        )
    }
  }
  return (
    <svg
      className="atlas-print"
      aria-hidden="true"
      viewBox="0 0 400 200"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="400" height="200" fill={a} />
      <g transform={flip ? 'translate(400) scale(-1 1)' : ''}>{scene()}</g>
      <rect
        x="5"
        y="5"
        width="390"
        height="190"
        rx="4"
        stroke={d}
        opacity=".65"
        fill="none"
      />
    </svg>
  )
}
