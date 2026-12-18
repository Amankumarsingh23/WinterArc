import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Form } from '../../core/practice-ui'
import { findings, natureLabels, pieces, photosUsed, type Finding } from './pieces'
import { editionLabel, periodText } from './purposes'
import { issuePath, pressRoot, removeEdition } from './repository'
import type { Stage, StudioProps } from './Studio'

const stageOf: Record<Finding['stage'], [Stage, string]> = { writing: ['writing', 'Writing'], photographs: ['photographs', 'Photographs'], evidence: ['evidence', 'Evidence'], layout: ['layout', 'Layout'] }

export default function Review({ db, row, draft, go, correcting, gathering }: StudioProps & { /** Figures are being counted. Publishing now would freeze a page without them. */ gathering: boolean }) {
  const navigate = useNavigate()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const list = findings(row), stops = list.filter((f) => f.level === 'stop'), checks = list.filter((f) => f.level === 'check')
  const photos = photosUsed(row).length, quoted = row.excerpts.filter((s) => s.kind !== 'photo').length
  const secret = row.articles.filter((a) => a.sensitive).length
  const opt = row.sections.filter((id) => ['people', 'practical', 'money', 'career', 'letters', 'dreams', 'life', 'travel'].includes(id)).length
  const external = row.articles.filter((a) => a.origin)
  const publish = async () => {
    wait(true)
    fail('')
    try {
      const saved = await draft.publish(correcting ? 'correct' : 'publish')
      navigate(issuePath(saved.id))
    } catch (problem) {
      const message = problem instanceof Error ? problem.message : ''
      fail(/[[{]/.test(message) || !message ? 'This edition could not be published. A field holds more than it can, or a title is missing.' : message)
      wait(false)
    }
  }
  const line = (f: Finding) => <li key={f.id}>{f.text} <button type="button" onClick={() => go(stageOf[f.stage][0])}>Open {stageOf[f.stage][1]}</button></li>
  return (
    <>
      <h2>Review and publish</h2>
      <p>{editionLabel(row)} · {periodText(row.period)} · {row.number}</p>
      {stops.length > 0 && <div role="alert" className="st-stops"><h3>Before you can publish</h3><ul>{stops.map(line)}</ul></div>}
      {checks.length > 0 && <div><h3>Worth a look</h3><ul className="st-notes">{checks.map(line)}</ul></div>}
      {!list.length && <p>The form is complete. Atlas cannot tell whether a sentence is true, so read it once as its editor.</p>}
      <h3>What this edition holds</h3>
      <ul>
        <li>{row.coverStory.trim() ? 'A front page story' : 'No front page story'}{row.articles.length ? ', and ' + (row.articles.length === 1 ? 'one piece' : row.articles.length + ' pieces') : ''}.</li>
        {row.articles.filter((a) => a.kind).map((a) => <li key={a.id}>{pieces[a.kind!].label}: {a.title || 'untitled'}{a.nature ? ' · ' + natureLabels[a.nature] : ''}{a.evidence?.length ? ' · ' + a.evidence.length + ' cited' : ''}</li>)}
        {external.length > 0 && <li>{external.length === 1 ? 'One piece' : external.length + ' pieces'} began as an external draft. The printed edition says so.</li>}
      </ul>
      <h3>Privacy</h3>
      <p>
        {photos + quoted + secret + opt ? 'The private copy holds ' + [photos && photos + (photos === 1 ? ' photograph' : ' photographs'), quoted && quoted + (quoted === 1 ? ' private excerpt' : ' private excerpts'), secret && secret + (secret === 1 ? ' private article' : ' private articles'), opt && opt + (opt === 1 ? ' personal department' : ' personal departments')].filter(Boolean).join(', ') + '.' : 'The private copy holds no photographs, private excerpts or private articles.'}
        {' '}The shareable view leaves out photographs, private excerpts, private articles, the front page story and the back page. It keeps the headline and subtitle, the figures, the named records and any article you have not marked private.
      </p>
      <p className="st-note">Publishing keeps this edition in your own archive on this device. It sends nothing anywhere. A printed copy or a PDF holds everything you see, so share one only if you mean to.</p>
      {gathering && <p role="status">Gathering records… You can publish when they have been counted.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="press-actions">
        {!correcting && <button type="button" onClick={async () => { if (await draft.save()) navigate(issuePath(row.id)) }}>Preview saved edition</button>}
        {!correcting && <button type="button" onClick={async () => { if (await draft.save()) navigate(issuePath(row.id) + '/print') }}>Print preview</button>}
        <button type="button" className="press-primary" disabled={busy || gathering || stops.length > 0 || draft.status.state === 'conflict'} onClick={() => void publish()}>{correcting ? 'Publish corrected revision' : 'Publish locally'}</button>
      </div>
      {correcting ? <p className="st-note">A correction is marked on the page with its revision number. The figures stay as they were unless you gather them again under Evidence.</p> : (
        <details>
          <summary>Delete this draft</summary>
          <Form label="Confirm edition deletion" action={async () => {
            // The save in progress must not bring the draft back, and leaving must not try to save it again.
            await draft.save()
            await removeEdition(db, row.id, draft.version.current)
            navigate(pressRoot + '/archive')
          }}>
            <p>Only this issue and its editorial copies will be deleted.</p>
          </Form>
        </details>
      )}
    </>
  )
}
