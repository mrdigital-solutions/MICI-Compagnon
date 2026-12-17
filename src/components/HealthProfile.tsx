import { Activity, Bone, Droplets, HeartPulse, Check, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { useI18n } from '../i18n'
import {
  profileLabel,
  isCustomProfile,
  namedProfile,
  groups,
  type Group,
  keys,
  fields,
  areas,
  modulesFor,
  type Profile,
  type Details,
} from '../utils/profile'
const box =
  'rounded-2xl bg-teal-50/80 dark:bg-slate-800 border border-teal-100 dark:border-slate-700 p-3.5 text-sm text-slate-800 dark:text-slate-100 space-y-3'
const chip =
  'rounded-xl px-3 py-2 text-xs font-semibold bg-white dark:bg-slate-900 border border-teal-700/20 aria-pressed:bg-teal-700 dark:aria-pressed:bg-teal-700 aria-pressed:text-white'
function toggle<T>(arr: T[], key: T) {
  return arr.includes(key) ? arr.filter((x) => x !== key) : [...arr, key]
}
export function HealthProfile({
  ids,
  expanded = false,
  inline = false,
  cards = false,
  change,
}: {
  expanded?: boolean
  inline?: boolean
  cards?: boolean
  ids: Profile[]
  change: (v: Profile[]) => void
}) {
  const en = useI18n().language === 'en'
  const [name, setName] = useState('')
  const [group, setGroup] = useState<Group>('general')
  const [duplicate, setDuplicate] = useState(false)
  const labels = en
    ? ['General', 'Digestive', 'Joints', 'Skin']
    : ['Général', 'Digestif', 'Articulations', 'Peau']
  function add() {
    const id = namedProfile(name, group)
    if (!id) return
    if (ids.some((k) => profileLabel(k, false).toLowerCase() === profileLabel(id, false).toLowerCase())) {
      setDuplicate(true)
      return
    }
    change([...ids, id])
    setName('')
    setGroup('general')
    setDuplicate(false)
  }
  const tones = [
    'bg-teal-50 text-teal-900',
    'bg-violet-50 text-violet-900',
    'bg-orange-50 text-orange-900',
    'bg-sky-50 text-sky-900',
  ]
  const fieldsView = (
    <>
      <p className="text-xs">
        {en
          ? 'Choose one or more conditions to tailor your journal. Leave blank for the general journal.'
          : 'Choisissez une ou plusieurs maladies pour adapter votre journal. Laissez vide pour le journal général.'}
      </p>
      {[keys.slice(0, 3), keys.slice(3, 6), keys.slice(6, 8), keys.slice(8)].map((group, i) => (
        <fieldset key={i} className={cards ? 'min-w-0' : undefined}>
          <legend className="text-xs font-bold mb-1">
            {
              (en
                ? ['Digestive', 'Joints', 'Skin', 'Other']
                : ['Digestif', 'Articulations', 'Peau', 'Autres'])[i]
            }
          </legend>
          <div className={cards ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap gap-1'}>
            {group.map((k) => {
              const Icon = ids.includes(k) ? Check : [Activity, Bone, Droplets, HeartPulse][i]
              return (
                <button
                  type="button"
                  className={
                    cards
                      ? 'flex items-center gap-1.5 p-2 rounded-xl text-left text-xs font-semibold min-h-11 dark:bg-slate-800 dark:text-slate-100 aria-pressed:bg-teal-700 dark:aria-pressed:bg-teal-700 aria-pressed:text-white ' +
                        tones[i]
                      : chip
                  }
                  key={k}
                  aria-pressed={ids.includes(k)}
                  onClick={() => change(toggle(ids, k))}
                >
                  {cards && <Icon size={17} className="shrink-0" />}
                  <span className="min-w-0 [overflow-wrap:anywhere]">{profileLabel(k, en)}</span>
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
      <div className="space-y-2 rounded-2xl bg-slate-50 dark:bg-slate-800 p-3">
        <label className="block text-xs font-bold">
          {en ? 'Add a condition' : 'Ajouter une maladie'}
          <input
            type="text"
            maxLength={80}
            autoComplete="off"
            className="mt-2 w-full bg-white dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-600 text-base font-normal"
            placeholder={en ? 'Condition name' : 'Nom de la maladie'}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setDuplicate(false)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                add()
              }
            }}
          />
        </label>
        {name.trim() && (
          <>
            <div className="flex items-end gap-2">
              <label className="flex-1 min-w-0 text-xs">
                {en ? 'Journal section' : 'Suivi dans le journal'}
                <select
                  className="mt-1 w-full bg-white dark:bg-slate-900 rounded-xl p-2.5 text-sm"
                  value={group}
                  onChange={(e) => setGroup(e.target.value as Group)}
                >
                  {groups.map((g, i) => (
                    <option key={g} value={g}>
                      {labels[i]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="flex items-center gap-1 bg-teal-700 rounded-xl text-white font-bold text-xs p-3"
                onClick={add}
              >
                <Plus size={16} />
                {en ? 'Add' : 'Ajouter'}
              </button>
            </div>
            {duplicate && (
              <p role="alert" className="text-xs">
                {en ? 'Already in your profile.' : 'Cette maladie figure déjà dans votre profil.'}
              </p>
            )}
          </>
        )}
        {ids.filter(isCustomProfile).map((id) => (
          <div
            key={id}
            className="flex gap-2 items-center rounded-xl bg-teal-100 text-teal-900 px-3 py-1 text-xs"
          >
            <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
              <b>{profileLabel(id, en)}</b> ·{' '}
              {labels[groups.findIndex((g) => id.startsWith('custom:' + g + ':'))]}
            </span>
            <button
              type="button"
              className="p-2"
              aria-label={(en ? 'Remove ' : 'Retirer ') + profileLabel(id, en)}
              onClick={() => {
                change(ids.filter((k) => k !== id))
                setDuplicate(false)
              }}
            >
              <X size={17} />
            </button>
          </div>
        ))}
      </div>
    </>
  )
  if (inline) return fieldsView
  return (
    <details className={box} open={expanded}>
      <summary className="font-bold cursor-pointer">
        {en ? 'Health profile' : 'Mon profil santé'}{' '}
        <span className="font-normal text-xs">
          {ids.length
            ? ' · ' + ids.map((k) => profileLabel(k, en)).join(', ')
            : en
              ? ' · Choose conditions (optional)'
              : ' · Choisir mes maladies (facultatif)'}
        </span>
      </summary>
      {fieldsView}
    </details>
  )
}
export function DailyDetails({
  ids,
  value,
  change,
}: {
  ids: Profile[]
  value: Details
  change: (d: Details) => void
}) {
  const en = useI18n().language === 'en',
    mods = modulesFor(ids)
  const [back, flip] = useState(false),
    [active, pick] = useState(''),
    signs = value.signs ?? [],
    pain = value.pain ?? {}
  const selected = areas.find((a) => a[0] === active)
  const colors = ['#fff', '#b7edca', '#a9dfdd', '#ffda86', '#ffa579', '#ef7272']
  return (
    <>
      {ids.length > 0 && (
        <div className={box}>
          <b>{en ? 'My tracking' : 'Mon suivi'}</b>
          <p className="text-xs [overflow-wrap:anywhere]">
            {ids.map((k) => profileLabel(k, en)).join(' · ')}
          </p>
          {mods.joint && (
            <label className="block text-xs font-semibold">
              {en ? 'Morning stiffness (minutes)' : 'Dérouillage matinal (minutes)'}
              <input
                type="number"
                min={0}
                max={1440}
                inputMode="numeric"
                placeholder="—"
                className="ml-2 p-2 w-20 rounded-lg bg-white dark:bg-slate-900"
                value={value.minutes ?? ''}
                onChange={(e) =>
                  change({
                    ...value,
                    minutes: e.target.value === '' ? undefined : e.target.valueAsNumber,
                  })
                }
              />
            </label>
          )}
          <div className="flex gap-1 flex-wrap">
            {fields
              .filter(([group]) => mods[group])
              .map(([, key, fr, eng]) => (
                <button
                  type="button"
                  key={key}
                  className={chip}
                  aria-pressed={signs.includes(key)}
                  onClick={() => change({ ...value, signs: toggle(signs, key) })}
                >
                  {en ? eng : fr}
                </button>
              ))}
          </div>
        </div>
      )}
      <details className={box}>
        <summary className="cursor-pointer font-bold">
          {en ? 'Pain map' : 'Ma carte des douleurs'} · {Object.keys(pain).length}
        </summary>
        <div className="flex gap-2">
          {[false, true].map((b) => (
            <button
              key={String(b)}
              type="button"
              className={chip}
              aria-pressed={b === back}
              onClick={() => {
                flip(b)
                pick('')
              }}
            >
              {b ? (en ? 'Back' : 'Dos') : en ? 'Front' : 'Face'}
            </button>
          ))}
        </div>
        <p className="text-xs">
          {en
            ? 'Select an area, then rate pain from 1 to 5. Zero clears the area.'
            : 'Touchez une zone puis notez la douleur de 1 à 5. Zéro efface la zone.'}
        </p>
        <svg viewBox="0 0 160 302" className="mx-auto h-72" aria-hidden="true">
          <g fill="#b9dcd8" stroke="#77b8b2">
            <ellipse cx="80" cy="24" rx="17" ry="21" />
            <path d="M70 39L69 49Q41 52 38 66L19 155Q19 170 31 161L52 89Q60 113 49 146L53 208L54 273L48 288Q48 296 67 292L78 172H82L93 292Q112 296 112 288L106 273L107 208L111 146Q100 113 108 89L129 161Q141 170 141 155L122 66Q119 52 91 49L90 39Z" />
          </g>
          {areas.map(([k, , , x, y]) =>
            (back && k === 'abdomen') || (!back && k === 'lumbar') ? null : (
              <g
                key={k}
                className="cursor-pointer"
                transform={'translate(' + (back ? 160 - x : x) + ' ' + y + ')'}
                onClick={() => pick(k)}
              >
                <circle r="18" fill="transparent" />
                <circle
                  r="11"
                  fill={colors[pain[k] || 0]}
                  stroke="#11776e"
                  strokeWidth={active === k ? 3 : 1}
                />
                <text textAnchor="middle" y="4" fontSize="12" fill="#163a37">
                  {pain[k] || '+'}
                </text>
              </g>
            ),
          )}
        </svg>
        <select
          className="w-full p-2 rounded-xl bg-white dark:bg-slate-900"
          aria-label={en ? 'Area' : 'Zone'}
          value={active}
          onChange={(e) => {
            pick(e.target.value)
            if (e.target.value === 'lumbar') flip(true)
            if (e.target.value === 'abdomen') flip(false)
          }}
        >
          <option value="">{en ? 'Choose an area' : 'Choisir une zone'}</option>
          {areas.map(([k, fr, eng]) => (
            <option key={k} value={k}>
              {en ? eng : fr}
              {pain[k] ? ' · ' + pain[k] + '/5' : ''}
            </option>
          ))}
        </select>
        {selected && (
          <div className="grid grid-cols-6 gap-1">
            {colors.map((c, n) => (
              <button
                type="button"
                key={n}
                className="py-2 rounded-xl text-slate-900 aria-pressed:ring-2 ring-teal-600"
                style={{ background: c }}
                aria-pressed={pain[active] === n}
                onClick={() => {
                  const next = { ...pain }
                  if (n) next[active] = n
                  else delete next[active]
                  change({ ...value, pain: next })
                }}
              >
                {n}
              </button>
            ))}
          </div>
        )}
      </details>
    </>
  )
}
