export default function WeatherArt({
  date,
  seed,
  night,
}: {
  date: Date
  seed: number
  night: boolean
}) {
  const month = date.getMonth() + 1,
    day = date.getDate()
  const season =
    month <= 2 || month === 12
      ? 'mist'
      : month <= 4
        ? 'petals'
        : month <= 6
          ? 'heat'
          : month <= 9
            ? 'rain'
            : 'leaves'
  const kites = month === 1 && day === 14,
    lanterns = month === 12 && day === 31
  return (
    <>
      {seed % 5 < 2 && !kites && !lanterns && (
        <g opacity=".45">
          {season === 'mist' ? (
            <path
              d="M40 188q180-20 340 0t210 0M40 224q240-20 500 0"
              fill="none"
              stroke="#d7ecec"
              strokeWidth="26"
              opacity=".45"
            />
          ) : season === 'heat' ? (
            <path
              d="M50 186H580M40 194H560M100 201H520"
              stroke="#ffdf8b"
              strokeWidth="3"
            />
          ) : (
            <g className={season === 'rain' ? 'study-rain' : ''}>
              {Array.from({ length: season === 'rain' ? 66 : 14 }, (_, i) => (
                <path
                  key={i}
                  transform={`translate(${80 + ((seed + i * 137) % 470)} ${(i * 43 + seed) % 263})`}
                  d={
                    season === 'rain' ? 'M0 0l-3 18' : 'M0 0q-11-3-7-12Q5-6 0 0'
                  }
                  stroke={season === 'rain' ? '#efffff' : 'none'}
                  fill={season === 'petals' ? '#ffe2dd' : '#df8134'}
                />
              ))}
            </g>
          )}
        </g>
      )}
      {kites || lanterns ? (
        Array.from({ length: lanterns ? 16 : 5 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${140 + ((i * 97) % 360)} ${69 + ((i * 37) % 100)})`}
          >
            {kites ? (
              <>
                <path d="M0 17q13 15 0 29" fill="none" stroke="#fff2bb" />
                <path
                  d="M0-14L12 0 0 18-12 0Z"
                  fill={i % 2 ? '#e86647' : '#ffc567'}
                />
              </>
            ) : (
              <>
                <circle r="16" fill="#ffd15f" opacity=".2" />
                <path fill="#ffba52" d="M-6-8H6L4 6H-4Z" />
              </>
            )}
          </g>
        ))
      ) : seed % 19 === 1 ? (
        <path
          fill="#201e27"
          d="M365 263q-5-28 7-34l-4-18 10 6 8-6-1 18q12 4 13 28q22 6 22-13q8 22-29 19Z"
        />
      ) : night && seed % 13 === 3 ? (
        <path stroke="#fff4c5" d="M223 109l68-52m-71 51h8m-4-4v8" />
      ) : !night && seed % 17 === 2 ? (
        <g transform="translate(242 85)">
          <path fill="#b44932" d="M-5 16C-45-30 45-30 5 16Z" />
          <path fill="#f8ba78" d="M-2 16C-19-30 19-30 2 16Z" />
          <path fill="#4a3230" d="M-5 19H5V26H-5Z" />
        </g>
      ) : null}
    </>
  )
}
