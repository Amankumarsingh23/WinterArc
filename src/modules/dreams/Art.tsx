export function Art({ seed = 0 }: { seed?: number }) {
  const colors = ['#296460', '#a55038', '#425574', '#766333']
  return (
    <svg
      className="land"
      viewBox="0 0 480 172"
      aria-hidden="true"
      style={{ color: colors[seed % 4] }}
    >
      <path fill="#ecdcb8" d="M0 0H480V172H0Z" />
      {Array.from({ length: 13 }, (_, i) => (
        <path
          key={i}
          d={'M0 ' + i * 16 + 'q80 -60 191 -15t185 -9t130 15'}
          stroke="#ab8852"
          opacity=".24"
          fill="none"
        />
      ))}
      <circle cx={102 + (seed % 244)} cy="67" r="43" fill="#de8252" />
      <path
        d="M0 115L78 55 128 99 198 26 270 109 340 64 480 134V172H0Z"
        fill="currentColor"
        opacity=".65"
      />
      <path d="M158 68L198 26 237 71 204 55 193 65 185 53Z" fill="#fff4d8" />
      <path
        d="M0 89Q85 137 164 118T330 108L480 66V172H0Z"
        fill="currentColor"
      />
      <path
        d="M248 106q-99 22 19 26t-37 40h86q70-37-41-43t-27-23"
        fill="#f3dca5"
      />
      <g stroke="#573f2b" fill="none">
        <path d="M32 80Q58 5 119 41T269 62 412 37" strokeDasharray="5 6" />
        <circle cx="412" cy="37" r="24" />
        <path d="M412 5l5 28 24 4-24 4-5 28-5-28-24-4 24-4Z" fill="#fff2cf" />
      </g>
      {[15, 44, 57, 89, 368, 387, 411, 454].map((x, i) => (
        <path
          key={x}
          transform={
            'translate(' + x + ' 162) scale(' + (0.45 + (i % 3) * 0.27) + ')'
          }
          fill="#173c38"
          d="M-3 0v-16h-22l14-24h-9l20-47 20 47h-9l14 24H3V0Z"
        />
      ))}
    </svg>
  )
}

export function Plate({ seed, category }: { seed: number; category: string }) {
  const index = [
    'Travel',
    'Creativity',
    'Adventure',
    'Learning',
    'Family',
  ].indexOf(category)
  const motif = index < 0 ? seed % 5 : index
  if (motif === 0) return <Art seed={seed} />
  return (
    <svg viewBox="0 0 480 172" aria-hidden="true" className="land">
      <rect
        width="480"
        height="172"
        fill={['', '#edd5b4', '#bdd1c7', '#e4c5ac', '#dad7b5'][motif]}
      />
      <path d="M10 10H470V162H10Z" fill="none" stroke="#926232" />
      <circle cx="240" cy="86" r="68" fill="#fff2d4" />
      <g stroke="#6e522f" fill="none">
        <path d="M55 86h85m200 0h85M90 80l8 6-8 6-8-6Zm300 0 8 6-8 6-8-6Z" />
      </g>
      <g stroke="#254b47" strokeWidth="3" strokeLinejoin="round" fill="#b85835">
        {motif === 1 ? (
          <g transform="rotate(-12 240 86)">
            <path d="M177 42h125v90H177Z" />
            <path
              d="M185 34q35-7 55 8 24-15 55-8v87q-35-7-55 4-24-11-55-4Z"
              fill="#fff8df"
            />
            <path d="M240 42v83M201 60h26m-26 12h20m-20 12h22" />
            <path d="M252 111l9-27 45-53 9 9-45 53Z" fill="#d99945" />
          </g>
        ) : motif === 2 ? (
          <>
            <path d="M166 113h150l-22 22H193Z" />
            <path d="M244 26v87m-8-78-51 68h51Z" fill="#28716a" />
            <path d="M253 47l42 56h-42Z" />
            <path d="M158 145q20-8 40 0t40 0 40 0 40 0" fill="none" />
          </>
        ) : motif === 3 ? (
          <>
            <path d="M172 108h136v26H172Z" />
            <path d="M183 82h116v26H183Z" fill="#ac893f" />
            <path d="M170 56l124-26 5 26-124 26Z" fill="#39716a" />
          </>
        ) : (
          <>
            <path d="M213 100q-18 26 2 42h50q20-16 2-42Z" />
            <path
              d="M240 100Q181 15 203 69T240 100Q306 15 277 69T240 100"
              fill="#43735b"
            />
            <circle cx="240" cy="52" r="23" />
            <circle cx="240" cy="52" r="10" fill="#ecc477" />
          </>
        )}
      </g>
    </svg>
  )
}
