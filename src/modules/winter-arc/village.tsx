import { WorldMural } from '../../atlas/WorldMural'
import { useEffect, useRef, useState, type Ref } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, Maximize2, Mountain } from 'lucide-react'
import { download } from '../../core/backup'
import { Dialog } from './forms'
import { formatDay, type Data } from './model'
import { canvasBlob } from '../../core/attachments'
import { useAction, type PersonalProps } from './personal-ui'
import { PageHead } from './screens'
import { scenery, villageProgress } from './village-data'

type Progress = ReturnType<typeof villageProgress>
type Plot = Progress['plots'][number]
const trees = [
  [54, 233, 0.8],
  [88, 256, 1.04],
  [201, 220, 0.88],
  [117, 316, 0.92],
  [218, 347, 0.66],
  [52, 390, 1.1],
  [94, 428, 0.95],
  [811, 217, 0.84],
  [851, 268, 1],
  [910, 262, 1.2],
  [886, 326, 0.92],
  [806, 398, 0.77],
  [874, 444, 1.02],
  [925, 384, 1.14],
  [243, 435, 0.9],
]
const forest = [
  [27, 307, 1.05],
  [139, 216, 0.8],
  [181, 271, 0.78],
  [190, 414, 0.84],
  [291, 453, 0.74],
  [706, 429, 0.82],
  [833, 468, 0.88],
  [953, 308, 0.88],
  [935, 220, 0.82],
]
const stars = Array.from({ length: 52 }, (_, i) => ({
  x: (73 * i + 21) % 956,
  y: 12 + ((31 * i + 17) % 126),
  size: 0.6 + (i % 4) * 0.34,
}))
const flakes = Array.from({ length: 24 }, (_, i) => ({
  x: (107 * i + 37) % 960,
  y: (77 * i + 21) % 500,
  size: 0.65 + (i % 3) * 0.5,
}))

function Pine({ x, y, scale }: { x: number; y: number; scale: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}>
      <ellipse fill="#809bab" opacity=".44" cx="6" cy="3" rx="19" ry="5" />
      <path fill="#564654" d="M-3 3V-19H4V3Z" />
      <path
        fill="#264952"
        d="M-25-8-13-31H-19L-9-49H-13L0-73 14-49H9L20-29H14L26-8Q0 4-25-8Z"
      />
      <path fill="#476b73" d="M0-73 14-49H9L20-29H14L26-8Q12-4 0-8Z" />
      <path
        fill="#d9e6e8"
        d="m0-73 13 23-10-3-4 4-10-3ZM-14-29Q0-24 15-29L20-21Q15-18 10-20L2-18-7-21-17-21Z"
      />
    </g>
  )
}

function HouseArt({ plot }: { plot: Plot }) {
  const { id, color, level } = plot
  if (!level)
    return (
      <g>
        <ellipse rx="38" ry="11" fill="#9eb7c2" opacity=".64" />
        <path
          d="M-8 0v-21m0 1h20l-5 5 5 4H-8"
          fill="#667f91"
          stroke="#536d80"
          strokeWidth="2"
        />
      </g>
    )
  return (
    <g transform={'scale(' + (1 + (level - 1) * 0.085) + ')'}>
      <ellipse fill="#8297ab" opacity=".48" cx="8" cy="5" rx="55" ry="13" />
      {id === 'clock' ? (
        <>
          <path d="M-19 0v-83h38V0Z" fill="#605e88" />
          <path d="M19 0v-83l16-9v80Z" fill="#3d4166" />
          <path d="M-25-81 0-115l40 22-21 13Z" fill="#e1e9ea" />
          <circle cy="-64" r="11" fill="#ffd08a" />
          <path d="M0-71v7l6 4" fill="none" stroke="#533848" strokeWidth="2" />
          <path d="M-6 0v-22h13V0Z" fill="#414568" />
        </>
      ) : (
        <>
          <path d="M-37 0v-39H27V0Z" fill={color} />
          <path d="M27 0v-39l25-15v40Z" fill="#384760" />
          <path d="m-43-34 36-38 40 36-6 6-35-28-27 27Z" fill="#344259" />
          <path d="m-7-72 23-13 44 35-27 14Z" fill="#788da3" />
          <path
            d="m-46-37 38-40 26-13 43 36-16 1-13 9-39-28-35 38Z"
            fill="#edf0ed"
          />
          <path d="M3-51v-21l9-5v20Z" fill="#3e4660" />
          <path d="M1-73l12-6 4 3-12 7Z" fill="#f1f1e9" />
          <path d="M-12 0v-23H2V0Z" fill="#343e55" />
          <path
            className="warm-window"
            d="M-32-25h12v13h-12Zm43 0h12v13H11Zm23-5 10-6v12l-10 6Z"
            fill="#ffc676"
          />
          <path d="M-26-25v13m43-13v13m-49-6h12m31 0h12" stroke="#8e5948" />
          {id === 'observatory' && (
            <>
              <path
                d="M-23-47a26 21 0 0 1 52 0Z"
                fill="#7795b4"
                stroke="#dce5ee"
                strokeWidth="3"
              />
              <path d="M6-49 26-77l10 7-20 23Z" fill="#b1d7df" />
            </>
          )}
          {id === 'post' && (
            <path
              d="M-15-34H9v-13h-24Zm0-13 12 8 12-8"
              fill="#efddcc"
              stroke="#784f61"
            />
          )}
          {id === 'cinema' && <path d="M-21-33H16v-7h-37Z" fill="#ffd590" />}
          {level > 1 && <path d="M-36-3h62v5h-62Z" fill="#d4e5eb" />}
        </>
      )}
    </g>
  )
}

export function VillageScene({
  progress,
  interactive = false,
  sceneRef,
  select,
}: {
  progress: Progress
  interactive?: boolean
  sceneRef?: Ref<SVGSVGElement>
  select?: (id: string) => void
}) {
  const { plots, visible } = progress
  return (
    <svg
      ref={sceneRef}
      className="village-scene"
      viewBox="0 0 960 500"
      width="960"
      height="500"
      xmlns="http://www.w3.org/2000/svg"
      role={interactive ? 'group' : 'img'}
      aria-label="An illustrated winter village at twilight"
    >
      <rect width="960" height="500" fill="#192a45" />
      <circle cx="786" cy="68" r="33" fill="#f2d6a4" opacity=".10" />
      <circle cx="786" cy="68" r="24" fill="#f2d6a4" />
      <circle cx="779" cy="63" r="5" fill="#dfbd9d" opacity=".55" />
      <circle cx="794" cy="77" r="8" fill="#dfbd9d" opacity=".45" />
      {stars.map((star, i) => (
        <circle
          key={i}
          cx={star.x}
          cy={star.y}
          r={star.size}
          fill="#d8e6ed"
          opacity={0.36 + (i % 5) * 0.12}
        />
      ))}
      {visible.has('aurora') && (
        <g fill="none" strokeLinecap="round">
          <path
            d="M-20 69Q178-39 360 40T669 19"
            stroke="#4dd8be"
            strokeWidth="37"
            opacity=".18"
          />
          <path
            d="M-20 68Q178-30 360 47T676 18"
            stroke="#86efd3"
            strokeWidth="8"
            opacity=".6"
          />
        </g>
      )}
      <path
        d="M0 204 133 79l119 95L388 59l131 122L626 96l126 116 126-111 82 62v337H0Z"
        fill="#374f6d"
      />
      <path
        d="m92 116 41-37 51 41-41-13-9 11-10-10Zm243-11 53-46 70 65-52-21-12 16-22-18Zm243 33 48-42 58 54-51-18-9 13-12-9Zm258 2 42-39 47 35-37-4-10 8-13-10Z"
        fill="#adbccc"
      />
      <path
        d="M0 217Q140 132 329 190T614 183Q820 148 960 194v306H0Z"
        fill="#7195ac"
      />
      <path
        d="M0 275Q170 173 370 224T701 204Q861 181 960 231v269H0Z"
        fill="#a9c1cf"
      />
      <path
        d="M0 315Q168 231 313 269T595 241Q769 223 960 279v221H0Z"
        fill="#c8d9df"
      />
      <path
        d="M0 427Q148 352 288 416T519 440Q717 381 960 453v47H0Z"
        fill="#bacfd9"
      />
      {visible.has('landscape') && (
        <path
          d="M2 455Q165 396 253 453T487 481Q690 424 957 478L960 500H0Z"
          fill="#8faebb"
        />
      )}
      <path
        d="M-20 451C143 394 262 432 368 372S508 298 612 327 820 348 986 288M435 335Q386 295 277 261M537 318Q574 262 558 197M657 334Q713 328 746 381M303 403Q406 449 515 440"
        fill="none"
        stroke="#7998aa"
        strokeWidth="26"
        opacity=".33"
      />
      <path
        d="M-20 451C143 394 262 432 368 372S508 298 612 327 820 348 986 288M435 335Q386 295 277 261M537 318Q574 262 558 197M657 334Q713 328 746 381M303 403Q406 449 515 440"
        fill="none"
        stroke="#dce6e7"
        strokeWidth="17"
      />
      {[...trees, ...(visible.has('forest') ? forest : [])].map(
        ([x, y, scale]) => (
          <Pine key={x} x={x} y={y} scale={scale} />
        ),
      )}
      {visible.has('square') && (
        <g transform="translate(476 356)">
          <ellipse rx="33" ry="8" fill="#89a6b6" opacity=".55" />
          <circle cy="-11" r="15" fill="#f4f6f2" />
          <circle cy="-31" r="10" fill="#f4f6f2" />
          <path d="M-12-35h25v-4H8v-11H-7v11h-5Z" fill="#455571" />
          <path d="M4-31h11l-9 4m-14 6h18l-3 5h-15Z" fill="#bc5c58" />
          <circle cx="-3" cy="-32" r="1.5" fill="#455571" />
          <circle cx="3" cy="-33" r="1.5" fill="#455571" />
        </g>
      )}
      {visible.has('lamps') &&
        [
          [120, 411],
          [388, 329],
          [630, 326],
          [804, 329],
          [405, 448],
        ].map(([x, y]) => (
          <g key={x} transform={'translate(' + x + ' ' + y + ')'}>
            <circle cy="-29" r="15" fill="#ffd07e" opacity=".35" />
            <path d="M0 0v-28" stroke="#53536c" strokeWidth="3" />
            <path
              d="M-5-26v-10H5v10Z"
              fill="#ffd07e"
              stroke="#53536c"
              strokeWidth="2"
            />
          </g>
        ))}
      {plots.map((plot) => (
        <g key={plot.id} transform={'translate(' + plot.x + ' ' + plot.y + ')'}>
          <HouseArt plot={plot} />
          {interactive && (
            <g
              role="button"
              tabIndex={0}
              aria-label={
                plot.name + (plot.level ? ', level ' + plot.level : ', locked')
              }
              className="plot-hit"
              onClick={() => select?.(plot.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  select?.(plot.id)
                }
              }}
            >
              <title>
                {plot.name} ·{' '}
                {plot.level
                  ? 'Level ' + plot.level
                  : plot.levels[0] + ' ' + plot.unit}
              </title>
              <rect
                x="-45"
                y={plot.level ? -75 : -30}
                width="98"
                height={plot.level ? 98 : 54}
                fill="transparent"
                rx="10"
              />
            </g>
          )}
        </g>
      ))}
      <g className="village-snow" pointerEvents="none">
        {flakes.map((flake, i) => (
          <circle
            key={i}
            cx={flake.x}
            cy={flake.y}
            r={flake.size}
            fill="#f5f9fb"
            opacity=".67"
          />
        ))}
      </g>
    </svg>
  )
}

export async function villageImage(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.querySelectorAll('.plot-hit').forEach((node) => node.remove())
  return createImageBitmap(
    await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(
        new Blob([new XMLSerializer().serializeToString(copy)], {
          type: 'image/svg+xml;charset=utf-8',
        }),
      )
      const img = new Image()
      img.onload = () => {
        URL.revokeObjectURL(url)
        resolve(img)
      }
      img.onerror = () => {
        URL.revokeObjectURL(url)
        reject(Error('Could not render the village illustration.'))
      }
      img.src = url
    }),
  )
}

export function VillagePreview({ data }: { data: Data }) {
  return (
    <Link to="/personal/village" className="panel village-preview">
      <div>
        <Mountain size={20} />
        <h2>Winter Village</h2>
        <p>Explore the village your days have built.</p>
      </div>
      <VillageScene progress={villageProgress(data)} />
    </Link>
  )
}

export function Village({ data }: PersonalProps) {
  const scene = useRef<SVGSVGElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    if (!frame.current) return
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    )
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])
  const [full, setFull] = useState(false)
  const [selected, select] = useState<string>()
  const action = useAction()
  const progress = villageProgress(data)
  const plot = progress.plots.find((r) => r.id === selected)
  const selectPlot = (id: string) => {
    const building = progress.plots.find((r) => r.id === id)
    if (building?.level) {
      setFull(false)
      navigate(building.path)
    } else select(id)
  }
  const requirement = (r: Plot) =>
    r.next === undefined
      ? 'Fully built'
      : r.id === 'post' && r.level === 2
        ? 'Five sealed letters and one reflection'
        : r.next.toLocaleString() + ' ' + r.unit
  const detail = plot && (
    <div className="village-detail panel" role="status">
      <div>
        <h3>{plot.name}</h3>
        <p>Unlocks at {requirement(plot)}</p>
      </div>
    </div>
  )
  return (
    <>
      <PageHead
        eyebrow="Personal space"
        title="Winter Village"
        description="Your days, studies and memories shape a little town in the snow."
      >
        <div className="actions">
          <button className="secondary" onClick={() => setFull(true)}>
            <Maximize2 size={16} /> Fullscreen
          </button>
          <button
            className="primary"
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                if (!scene.current) return
                const bitmap = await villageImage(scene.current)
                const canvas = document.createElement('canvas')
                canvas.width = 1920
                canvas.height = 1080
                const ctx = canvas.getContext('2d')!
                ctx.fillStyle = '#192a45'
                ctx.fillRect(0, 0, 1920, 1080)
                ctx.drawImage(bitmap, 0, 0, 1920, 1000)
                bitmap.close()
                ctx.fillStyle = '#f3dec4'
                ctx.font = '37px Georgia'
                ctx.fillText('Winter Village', 48, 1052)
                download(
                  await canvasBlob(canvas),
                  'winter-village-postcard.png',
                )
              })
            }
          >
            <Download size={16} /> Postcard
          </button>
        </div>
      </PageHead>
<WorldMural world="village" wide />
      {action.error}
      <div
        ref={frame}
        className={'village-frame ' + (visible ? 'village-moving' : '')}
      >
        <VillageScene
          progress={progress}
          interactive
          sceneRef={scene}
          select={selectPlot}
        />
      </div>
      {detail}
      <section className="panel village-guide">
        <div className="section-title">
          <h2>Village progress</h2>
          <span className="hint">{progress.days} distinct logged days</span>
        </div>
        <ul>
          {progress.plots.map((r) => {
            const unlock = data.village.find(
              (row) => row.milestone === r.id + ':' + r.level,
            )
            return (
              <li key={r.id}>
                <span
                  className="plot-dot"
                  style={{ background: r.level ? r.color : 'var(--muted)' }}
                />
                <div>
                  <strong>{r.name}</strong>
                  <small>
                    {r.current.toLocaleString()} {r.unit}
                    {unlock &&
                      ' · Built ' + formatDay(unlock.unlocked.slice(0, 10))}
                  </small>
                </div>
                <span>
                  {r.level ? 'Level ' + r.level : 'Locked'}
                  <small>{requirement(r)}</small>
                </span>
                {r.level ? (
                  <Link className="secondary" to={r.path}>
                    Visit
                  </Link>
                ) : null}
              </li>
            )
          })}
        </ul>
        <h3>Landscape</h3>
        <div className="scenery-list">
          {scenery.map((item) => (
            <span key={item.id}>
              {item.name}{' '}
              <small>
                {progress.visible.has(item.id)
                  ? 'Unlocked'
                  : item.days + ' days'}
              </small>
            </span>
          ))}
        </div>
      </section>
      {full && (
        <div className="village-full">
          <Dialog title="Winter Village" close={() => setFull(false)}>
            <div className="village-frame village-moving">
              <VillageScene
                progress={progress}
                interactive
                select={selectPlot}
              />
            </div>
            {detail}
          </Dialog>
        </div>
      )}
    </>
  )
}
