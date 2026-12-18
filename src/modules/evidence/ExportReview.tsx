import { useMemo, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { download } from '../brain/repository'
import type { EvidencePacket } from './contract'
import { toJson, toMarkdown, toPrompt, toReport } from './export'
import { leavesDevice } from './scopes'

const formats = {
  prompt: ['AI prompt', 'The evidence below, with instructions to use only what it says.', toPrompt],
  markdown: ['Readable document', 'Markdown, for a notes app or a printout.', toMarkdown],
  report: ['Short factual report', 'Figures in plain sentences.', toReport],
  json: ['Structured data', 'JSON, following the Atlas evidence contract.', toJson],
} as const
type Format = keyof typeof formats

/**
 * Everything that could leave the page, shown in full before it can be copied or saved. Nothing is
 * sent: the only ways out are the clipboard and a file, each pressed by the owner.
 */
export function ExportReview({ packet }: { packet: EvidencePacket }) {
  const external = packet.scope === 'external'
  const outward = leavesDevice(packet.scope)
  const [format, setFormat] = useState<Format>(external ? 'prompt' : 'markdown')
  const [confirmed, setConfirmed] = useState('')
  const [message, setMessage] = useState('')
  const text = useMemo(() => formats[format][2](packet), [format, packet])
  // A confirmation covers exactly one text. Any change to the evidence or the format asks again.
  // Returning to an earlier text does not bring its confirmation back.
  if (confirmed && confirmed !== text) setConfirmed('')
  const ok = !!text && confirmed === text
  const words = text.split(/\s+/).filter(Boolean).length
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copied. Where it goes next is your decision.')
    } catch {
      setMessage('The browser did not allow copying. Select the text above and copy it yourself.')
    }
  }
  return (
    <section className="rd-export" aria-labelledby="rd-export-title">
      <h2 id="rd-export-title">Review and export</h2>
      <p>{outward ? 'This is the complete text, exactly as it would be copied. Read it before you share it.' : 'This report was prepared for you. It can hold private records and links into Atlas, so keep it on your own devices.'}</p>
      <div className="rd-tabs" role="group" aria-label="Format">
        {(Object.keys(formats) as Format[]).filter((f) => f !== 'prompt' || external).map((f) => (
          <button key={f} type="button" aria-pressed={f === format} onClick={() => { setFormat(f); setMessage('') }}>{formats[f][0]}</button>
        ))}
      </div>
      <p className="cx-muted">{formats[format][1]} {words.toLocaleString('en-IN')} words.</p>
      <pre className="rd-outbound" tabIndex={0} role="region" aria-label={'Complete text: ' + formats[format][0]}>{text}</pre>
      {external && <p className="cx-note">Once you paste this into an AI service, that service holds it and its own privacy terms apply. Atlas cannot take it back.</p>}
      <label className="cx-inline rd-confirm">
        <input type="checkbox" checked={ok} onChange={(e) => { setConfirmed(e.target.checked ? text : ''); setMessage('') }} />
        {outward ? 'I have read this text and want to share it' : 'I will keep this private report to myself'}
      </label>
      <p className="rd-row">
        <button type="button" className="rd-button" disabled={!ok} onClick={() => void copy()}><Copy size={16} aria-hidden="true" /> {format === 'prompt' ? 'Copy AI Prompt' : 'Copy'}</button>
        <button type="button" className="rd-button rd-quiet" disabled={!ok} onClick={() => {
          download('atlas-evidence-' + packet.period.from + '-to-' + packet.period.to + (format === 'json' ? '.json' : format === 'report' ? '.txt' : '.md'), text, format === 'json' ? 'application/json' : 'text/plain')
          setMessage('Saved to your downloads.')
        }}><Download size={16} aria-hidden="true" /> Save as a file</button>
        <span role="status">{message && <><Check size={15} aria-hidden="true" /> {message}</>}</span>
      </p>
    </section>
  )
}
