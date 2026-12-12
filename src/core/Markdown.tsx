import { sourceUrl } from './brain-schema'

function Inline({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\[[^\]\n]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
        .map((part, index) => {
          const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
          if (link && sourceUrl.safeParse(link[2]).success)
            return (
              <a key={index} href={link[2]} target="_blank" rel="noreferrer">
                {link[1]}
              </a>
            )
          if (part.startsWith('**') && part.endsWith('**'))
            return <strong key={index}>{part.slice(2, -2)}</strong>
          if (part.startsWith('`') && part.endsWith('`'))
            return <code key={index}>{part.slice(1, -1)}</code>
          return part
        })}
    </>
  )
}
export function Markdown({ text }: { text: string }) {
  return (
    <div className="brain-prose">
      {text.split(/(```[^\n]*\n[\s\S]*?\n```)/g).map((block, i) => {
        if (block.startsWith('```') && block.endsWith('```'))
          return <pre key={i}>{block.slice(block.indexOf('\n') + 1, -3)}</pre>
        return block
          .split(/\r?\n\s*\r?\n/)
          .filter(Boolean)
          .map((line, j) => {
            if (/^#{1,6} /.test(line))
              return (
                <h3 key={i + ':' + j}>
                  <Inline text={line.replace(/^#+ /, '')} />
                </h3>
              )
            if (line.startsWith('> '))
              return (
                <blockquote key={i + ':' + j}>
                  <Inline text={line.replace(/^> /gm, '')} />
                </blockquote>
              )
            return (
              <p key={i + ':' + j}>
                <Inline text={line} />
              </p>
            )
          })
      })}
    </div>
  )
}
