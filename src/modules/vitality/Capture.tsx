import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { stampRow } from '../../core/identity'
import { exactLocalTime, localInput, type Workout } from './metrics'
import {
  saveEntry,
  saveWeight,
  type Category,
  type Entry,
  type LibraryItem,
  type Weight,
} from './repository'
import {
  ArcPicker,
  Field,
  Form,
  categories,
  numeric,
  value,
  type Context,
} from './ui'

const factors = ['energy', 'mood', 'stress', 'recovery', 'wellbeing'] as const
function Rating({ name, initial }: { name: string; initial?: number }) {
  return (
    <label>
      {name[0].toUpperCase() + name.slice(1)}
      <select name={name} defaultValue={initial ?? ''}>
        <option value="">Skip</option>
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n} of 5
          </option>
        ))}
      </select>
    </label>
  )
}
function Timer() {
  const [until, setUntil] = useState(0)
  const [remaining, setRemaining] = useState(0)
  useEffect(() => {
    if (!until) return
    const tick = () =>
      setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000)))
    tick()
    const timer = window.setInterval(tick, 300)
    return () => window.clearInterval(timer)
  }, [until])
  return (
    <div className="vit-actions">
      <button type="button" onClick={() => setUntil(Date.now() + 60000)}>
        Start 1-minute rest
      </button>
      {until > 0 && (
        <>
          <span role="status">
            {remaining ? remaining + ' s remaining' : 'Rest timer finished'}
          </span>
          <button type="button" onClick={() => setUntil(0)}>
            Reset timer
          </button>
        </>
      )}
    </div>
  )
}
type EditWorkout = {
  exerciseId?: string
  name: string
  sets: { reps: string; kg: string }[]
}
function WorkoutFields({
  db,
  row,
  template,
  onChange,
}: {
  db: Context['db']
  row?: Workout
  template?: string
  onChange: (items: EditWorkout[]) => void
}) {
  const library = useLiveQuery(
    () => db.rows('vitalityLibrary').toArray(),
    [db],
    [],
  )
  const [items, setItems] = useState<EditWorkout[]>(
    () =>
      row?.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({
          reps: String(set.reps),
          kg: set.kg?.toString() ?? '',
        })),
      })) ?? [],
  )
  const [selection, select] = useState('')
  const [plan, setPlan] = useState(template ?? '')
  const [applied, setApplied] = useState(false)
  const exercises = library.filter(
    (item) => item.kind === 'exercise' && !item.archived,
  )
  const plans = library.filter(
    (item) => item.kind === 'routine' && !item.archived,
  )
  function change(next: EditWorkout[]) {
    setItems(next)
    onChange(next)
  }
  function move(index: number, direction: number) {
    const next = [...items]
    const to = index + direction
    if (to < 0 || to >= next.length) return
    ;[next[index], next[to]] = [next[to], next[index]]
    change(next)
  }
  return (
    <>
      <div className="vit-fields">
        <Field
          name="title"
          label="Workout name"
          initial={row?.title ?? 'Workout'}
          required
        />
        <Field
          name="minutes"
          label="Duration (minutes)"
          initial={row?.minutes}
          type="number"
          min={0}
        />
        <label>
          Reusable routine
          <select
            value={plan}
            onChange={(event) => {
              setPlan(event.target.value)
              setApplied(false)
            }}
          >
            <option value="">No routine</option>
            {plans.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={!plan || applied}
          onClick={() => {
            const selected = plans.find((item) => item.id === plan)
            if (selected) {
              change([
                ...items,
                ...(selected.exercises ?? []).map((exercise) => ({
                  exerciseId: exercise.id,
                  name: exercise.name,
                  sets: [],
                })),
              ])
              setApplied(true)
            }
          }}
        >
          Add routine exercises
        </button>
        <label>
          Exercise
          <select
            value={selection}
            onChange={(event) => select(event.target.value)}
          >
            <option value="">Choose an exercise</option>
            {exercises.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <div className="vit-actions">
          <button
            type="button"
            disabled={!selection}
            onClick={() => {
              const selected = exercises.find((item) => item.id === selection)
              if (selected)
                change([
                  ...items,
                  { exerciseId: selected.id, name: selected.title, sets: [] },
                ])
            }}
          >
            Add exercise
          </button>
          <button
            type="button"
            onClick={() =>
              change([...items, { name: '', sets: [{ reps: '', kg: '' }] }])
            }
          >
            Add custom exercise
          </button>
        </div>
      </div>
      {items.map((exercise, index) => (
        <section className="vit-exercise" key={index}>
          <label>
            Exercise name
            <input
              required
              value={exercise.name}
              onChange={(event) =>
                change(
                  items.map((item, i) =>
                    i === index ? { ...item, name: event.target.value } : item,
                  ),
                )
              }
            />
          </label>
          {exercise.sets.map((set, setIndex) => (
            <div className="vit-set" key={setIndex}>
              <label>
                Repetitions
                <input
                  aria-label={'Repetitions set ' + (setIndex + 1)}
                  type="number"
                  min={1}
                  value={set.reps}
                  onChange={(event) =>
                    change(
                      items.map((item, i) =>
                        i === index
                          ? {
                              ...item,
                              sets: item.sets.map((value, j) =>
                                j === setIndex
                                  ? { ...value, reps: event.target.value }
                                  : value,
                              ),
                            }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Resistance (kg)
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={set.kg}
                  onChange={(event) =>
                    change(
                      items.map((item, i) =>
                        i === index
                          ? {
                              ...item,
                              sets: item.sets.map((value, j) =>
                                j === setIndex
                                  ? { ...value, kg: event.target.value }
                                  : value,
                              ),
                            }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  change(
                    items.map((item, i) =>
                      i === index
                        ? {
                            ...item,
                            sets: item.sets.filter((_, j) => j !== setIndex),
                          }
                        : item,
                    ),
                  )
                }
              >
                Remove set
              </button>
            </div>
          ))}
          <div className="vit-actions">
            <button
              type="button"
              onClick={() =>
                change(
                  items.map((item, i) =>
                    i === index
                      ? { ...item, sets: [...item.sets, { reps: '', kg: '' }] }
                      : item,
                  ),
                )
              }
            >
              Add set
            </button>
            <button
              type="button"
              disabled={index === 0}
              onClick={() => move(index, -1)}
            >
              Move up
            </button>
            <button
              type="button"
              disabled={index === items.length - 1}
              onClick={() => move(index, 1)}
            >
              Move down
            </button>
            <button
              type="button"
              onClick={() => change(items.filter((_, i) => i !== index))}
            >
              Remove exercise
            </button>
          </div>
        </section>
      ))}
      <label className="vit-check">
        <input type="checkbox" name="draft" defaultChecked={row?.draft} />
        Save as unfinished workout
      </label>
      <Timer />
    </>
  )
}
export default function Capture({
  db,
  arcs,
  prefs,
  today,
  kind,
  row,
  weight,
  template,
  done,
}: Context & {
  kind: Category
  row?: Entry
  weight?: Weight
  template?: string
  done: () => void
}) {
  const [exerciseEdits, setExercises] = useState<EditWorkout[]>()
  const [mealPlan, setMealPlan] = useState('')
  const library = useLiveQuery(
    async (): Promise<LibraryItem[]> =>
      ['meal', 'sport'].includes(kind)
        ? db
            .rows('vitalityLibrary')
            .where('kind')
            .equals(kind)
            .filter((item) => !item.archived)
            .toArray()
        : [],
    [db, kind],
    [],
  )
  const active = row ?? weight
  const meal = row?.kind === 'meal' ? row : undefined
  const selectedMeal = library.find((item) => item.id === mealPlan)
  const browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return (
    <Form
      label="Save record"
      submit={async (data) => {
        const category = categories.find((item) => item.id === kind)
        if (!category) throw Error('Choose a tracking category.')
        const base = {
          ...stampRow(active?.id, active?.created),
          date: value(data, 'date'),
          arcId: value(data, 'arc') || undefined,
          notes: value(data, 'notes') || undefined,
        }
        const n = (key: string) => numeric(data, key)
        const s = (key: string) => value(data, key)
        if (kind === 'weight')
          await saveWeight(db, {
            ...base,
            kg: n('kg')!,
            time: s('time') || undefined,
          })
        else {
          let entry: Entry
          switch (kind) {
            case 'body':
              entry = {
                ...base,
                kind,
                measurement: s('measurement'),
                centimetres: n('centimetres')!,
              }
              break
            case 'workout': {
              const exercises =
                exerciseEdits?.map(({ name, exerciseId, sets }) => ({
                  name: name.trim(),
                  exerciseId,
                  sets: sets
                    .filter((set) => set.reps !== '' || set.kg !== '')
                    .map((set) => ({
                      reps: Number(set.reps),
                      kg: set.kg === '' ? undefined : Number(set.kg),
                    })),
                })) ?? (row?.kind === 'workout' ? row.exercises : [])
              entry = {
                ...base,
                kind,
                title: s('title'),
                minutes: n('minutes'),
                draft: data.has('draft'),
                exercises,
              }
              break
            }
            case 'sport':
              entry = {
                ...base,
                kind,
                title: s('title'),
                minutes: n('minutes'),
                distance: n('distance'),
                location: s('location') || undefined,
                result: s('result') || undefined,
              }
              break
            case 'sleep': {
              const original = row?.kind === 'sleep' ? row : undefined
              const start =
                original &&
                localInput(new Date(original.start)) === s('start') &&
                !s('startFold')
                  ? original.start
                  : exactLocalTime(
                      s('start'),
                      s('startFold') === 'later' ? 'later' : 'earlier',
                    )
              const end =
                original &&
                localInput(new Date(original.end)) === s('end') &&
                !s('endFold')
                  ? original.end
                  : exactLocalTime(
                      s('end'),
                      s('endFold') === 'later' ? 'later' : 'earlier',
                    )
              if (Date.parse(end) <= Date.parse(start))
                throw Error('Wake-up must be after bedtime.')
              entry = {
                ...base,
                kind,
                start,
                end,
                zone:
                  original?.start === start && original?.end === end
                    ? original.zone
                    : browserZone,
                nap: data.has('nap'),
                quality: n('quality'),
              }
              break
            }
            case 'meal':
              entry = {
                ...base,
                kind,
                title: s('title'),
                category: s('category'),
                favorite: data.has('favorite'),
                calories: prefs?.vitalityNutrition
                  ? n('calories')
                  : meal?.calories,
                protein: prefs?.vitalityNutrition
                  ? n('protein')
                  : meal?.protein,
                carbohydrate: prefs?.vitalityNutrition
                  ? n('carbohydrate')
                  : meal?.carbohydrate,
                fat: prefs?.vitalityNutrition ? n('fat') : meal?.fat,
              }
              break
            case 'water':
              entry = { ...base, kind, ml: n('ml')! }
              break
            case 'checkin':
              entry = {
                ...base,
                kind,
                energy: n('energy'),
                mood: n('mood'),
                stress: n('stress'),
                recovery: n('recovery'),
                wellbeing: n('wellbeing'),
              }
              break
          }
          await saveEntry(db, entry)
        }
        done()
      }}
    >
      <div className="vit-fields">
        <Field
          name="date"
          label="Record date"
          type="date"
          initial={active?.date ?? today}
          required
        />
        <ArcPicker arcs={arcs} initial={active ? active.arcId : undefined} />
      </div>
      {kind === 'weight' && (
        <div className="vit-fields">
          <Field
            name="kg"
            label="Weight (kg)"
            type="number"
            required
            min={0.01}
            max={1000}
            initial={weight?.kg}
          />
          <Field
            name="time"
            label="Time"
            type="time"
            initial={weight?.time?.slice(0, 5)}
          />
        </div>
      )}
      {kind === 'body' && (
        <div className="vit-fields">
          <Field
            name="measurement"
            label="Measurement name"
            initial={row?.kind === 'body' ? row.measurement : undefined}
            required
          />
          <Field
            name="centimetres"
            label="Centimetres"
            type="number"
            min={0.01}
            required
            initial={row?.kind === 'body' ? row.centimetres : undefined}
          />
        </div>
      )}
      {kind === 'workout' && (
        <WorkoutFields
          db={db}
          row={row?.kind === 'workout' ? row : undefined}
          template={template}
          onChange={setExercises}
        />
      )}
      {kind === 'sport' && (
        <div className="vit-fields">
          <label>
            Sport or activity
            <input
              name="title"
              required
              list="vitality-sports"
              defaultValue={row?.kind === 'sport' ? row.title : undefined}
            />
            <datalist id="vitality-sports">
              {library.map((item) => (
                <option key={item.id} value={item.title} />
              ))}
            </datalist>
          </label>
          <Field
            name="minutes"
            label="Duration (minutes)"
            type="number"
            min={0}
            initial={row?.kind === 'sport' ? row.minutes : undefined}
          />
          <Field
            name="distance"
            label="Distance (km)"
            type="number"
            min={0}
            initial={row?.kind === 'sport' ? row.distance : undefined}
          />
          <Field
            name="location"
            label="Location label"
            initial={row?.kind === 'sport' ? row.location : undefined}
          />
          <Field
            name="result"
            label="Match result"
            initial={row?.kind === 'sport' ? row.result : undefined}
          />
        </div>
      )}
      {kind === 'sleep' && (
        <>
          <p className="vit-muted">
            Times use this device’s timezone ({browserZone}). Choose an
            occurrence if a clock time repeats.
          </p>
          <div className="vit-fields">
            <Field
              name="start"
              label="Bedtime"
              type="datetime-local"
              required
              initial={
                row?.kind === 'sleep'
                  ? localInput(new Date(row.start))
                  : undefined
              }
            />
            <Field
              name="end"
              label="Wake-up"
              type="datetime-local"
              required
              initial={
                row?.kind === 'sleep'
                  ? localInput(new Date(row.end))
                  : undefined
              }
            />
            <label>
              Bedtime occurrence
              <select name="startFold">
                <option value="">Default or previously saved</option>
                <option value="earlier">Earlier occurrence</option>
                <option value="later">Later occurrence</option>
              </select>
            </label>
            <label>
              Wake-up occurrence
              <select name="endFold">
                <option value="">Default or previously saved</option>
                <option value="earlier">Earlier occurrence</option>
                <option value="later">Later occurrence</option>
              </select>
            </label>
            <Rating
              name="quality"
              initial={row?.kind === 'sleep' ? row.quality : undefined}
            />
            <label className="vit-check">
              <input
                type="checkbox"
                name="nap"
                defaultChecked={row?.kind === 'sleep' && row.nap}
              />
              Nap
            </label>
          </div>
        </>
      )}
      {kind === 'meal' && (
        <>
          {!meal && library.length > 0 && (
            <label>
              Meal template
              <select
                value={mealPlan}
                onChange={(event) => setMealPlan(event.target.value)}
              >
                <option value="">Write a new meal</option>
                {library.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="vit-fields" key={mealPlan}>
            <label>
              Meal category
              <input
                name="category"
                required
                list="vitality-meals"
                defaultValue={meal?.category ?? 'Dinner'}
              />
              <datalist id="vitality-meals">
                {['Breakfast', 'Lunch', 'Dinner', 'Snack'].map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </label>
            <Field
              name="title"
              label="Meal description"
              initial={meal?.title ?? selectedMeal?.title}
              required
            />
            {prefs?.vitalityNutrition && (
              <>
                {(['calories', 'protein', 'carbohydrate', 'fat'] as const).map(
                  (key) => (
                    <Field
                      key={key}
                      name={key}
                      label={
                        key === 'calories' ? 'Calories (kcal)' : key + ' (g)'
                      }
                      type="number"
                      min={0}
                      initial={meal?.[key]}
                    />
                  ),
                )}
              </>
            )}
            <label className="vit-check">
              <input
                type="checkbox"
                name="favorite"
                defaultChecked={meal?.favorite}
              />
              Favourite meal
            </label>
          </div>
        </>
      )}
      {kind === 'water' && (
        <Field
          name="ml"
          label="Water (mL)"
          type="number"
          min={1}
          required
          initial={row?.kind === 'water' ? row.ml : undefined}
        />
      )}
      {kind === 'checkin' && (
        <div className="vit-fields">
          {factors.map((key) => (
            <Rating
              key={key}
              name={key}
              initial={row?.kind === 'checkin' ? row[key] : undefined}
            />
          ))}
        </div>
      )}
      <label>
        {kind === 'checkin' ? 'Private reflection' : 'Notes'}
        <textarea
          name="notes"
          defaultValue={active?.notes ?? selectedMeal?.details}
        />
      </label>
    </Form>
  )
}
