import { useState } from 'react'
import {
  Area,
  Choice,
  Form,
  Input,
  num,
  val,
  type World,
} from '../../core/practice-ui'
import {
  applyPreview,
  filePreview,
  onlinePreview,
  type Preview,
} from './platform-import'

export default function Import({ db, zone }: World) {
  const [preview, setPreview] = useState<Preview>()
  const [result, setResult] = useState('')
  return (
    <>
      <h1>Import practice records</h1>
      <h2>Local problem list</h2>
      <p>
        Use a JSON array containing platform, externalId and title. Optional
        fields are URL, rating and an array of tags.
      </p>
      <Form
        label="Preview local JSON"
        action={async (f) => {
          setPreview(undefined)
          setResult('')
          const file = f.get('file')
          if (file instanceof File && file.size > 4_000_000)
            throw Error('Choose a JSON file up to 4 MB.')
          setPreview(
            filePreview(
              file instanceof File && file.size
                ? await file.text()
                : val(f, 'json'),
            ),
          )
        }}
      >
        <label>
          Choose a JSON file
          <input name="file" type="file" accept=".json,application/json" />
        </label>
        <Area name="json" label="Or paste a JSON array" />
      </Form>
      <h2>Public Codeforces records</h2>
      <p>
        Each preview makes one request to Codeforces. Submission pages contain
        up to 100 records. Nothing is saved until you apply the preview.
      </p>
      <Form
        label="Fetch public preview"
        action={async (f) => {
          setPreview(undefined)
          setResult('')
          setPreview(
            await onlinePreview(
              val(f, 'mode') as 'submissions' | 'ratings' | 'upcoming',
              val(f, 'handle'),
              num(f, 'page') ?? 1,
              zone,
            ),
          )
        }}
      >
        <Input name="handle" label="Public Codeforces handle" />
        <Choice
          name="mode"
          label="Public data"
          options={[
            { id: 'submissions', label: 'Submissions' },
            { id: 'ratings', label: 'Rating history' },
            { id: 'upcoming', label: 'Upcoming contests' },
          ]}
        />
        <Input name="page" label="Submission page" type="number" value={1} />
      </Form>
      {preview && (
        <section className="pw-card">
          <h2>Import preview</h2>
          <p>
            {preview.problems.length} problems · {preview.attempts.length}{' '}
            attempts · {preview.contests.length} contests · {preview.skipped}{' '}
            skipped
          </p>
          <ul className="pw-list">
            {[...preview.problems, ...preview.contests]
              .slice(0, 12)
              .map((row, index) => (
                <li key={index}>
                  {row.title} · {row.platform}
                </li>
              ))}
          </ul>
          <Form
            label="Apply import"
            action={async () =>
              setResult(
                (await applyPreview(db, preview)) + ' new records saved.',
              )
            }
          >
            <p>
              Matching platform identifiers and submission IDs keep their
              existing records.
            </p>
          </Form>
          {result && <p role="status">{result}</p>}
        </section>
      )}
    </>
  )
}
