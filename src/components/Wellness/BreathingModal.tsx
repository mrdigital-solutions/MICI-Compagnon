import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  LayoutGrid,
  BatteryLow,
  CloudRain,
  CloudLightning,
  HeartPulse,
  ChevronRight,
  Heart,
  Moon,
  X,
  Wind,
  Hand,
  Leaf,
  Footprints,
  Syringe,
  BatteryMedium,
  Cloud,
  HeartHandshake,
  Waves,
  NotebookPen,
  CalendarDays,
  Sun,
} from 'lucide-react'
import { useI18n } from '../../i18n'
import { journeys } from './journeys'
import { soundscape } from './soundscape'
import './bubble.css'
const icons = [
  Wind,
  Hand,
  Leaf,
  Footprints,
  Syringe,
  BatteryMedium,
  Cloud,
  Moon,
  HeartHandshake,
  Waves,
  NotebookPen,
  CalendarDays,
]
const key = 'mici.bubble.v1'
type RecordItem = {
  id: number
  date: number
  seconds: number
  before?: number
  after?: number
  note: string
}
type Data = { favorites: number[]; history: RecordItem[]; suggest: boolean }
function read(): Data {
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    if (Array.isArray(data?.history) && Array.isArray(data?.favorites))
      return data
  } catch {
    /* private browsing */
  }
  return { favorites: [], history: [], suggest: false }
}
export function BreathingModal({
  onClose,
  onCard,
  today,
  hidden,
}: {
  onClose: () => void
  onCard: () => void
  today: boolean
  hidden: boolean
}) {
  const { language, t } = useI18n(),
    en = language === 'en'
  const l = (fr: string, eng: string) => (en ? eng : fr)
  const list = journeys(en)
  const [data, setData] = useState(read),
    [error, setError] = useState(''),
    [audioError, setAudioError] = useState(false)
  const [id, select] = useState(-1),
    [step, setStep] = useState(-1),
    [paused, pause] = useState(false),
    [elapsed, tick] = useState(0),
    [seconds, count] = useState(0)
  const [night, setNight] = useState(
      document.documentElement.classList.contains('dark'),
    ),
    [voice, speak] = useState(false),
    [sound, setSound] = useState(0),
    [volume, setVolume] = useState(0.32),
    [minutes, duration] = useState(5)
  const [before, startScore] = useState<number>(),
    [after, endScore] = useState<number>(),
    [note, write] = useState(''),
    [energy, power] = useState(50),
    [checks, check] = useState<number[]>([])
  const [filter, show] = useState(-1)
  const narrator = useRef<AudioContext | null>(null)
  function enableNarration() {
    try {
      narrator.current ??= new AudioContext()
      void narrator.current.resume().catch(() => setAudioError(true))
    } catch {
      setAudioError(true)
    }
  }
  const options = (i: number) =>
    i === 9
      ? [5, 10, 15, 20]
      : i === 0
        ? [0.5, 1, 2, 3, 5, 10]
        : [1, 2, 3, 5, 10]
  const timeLabel = (m: number) => (m === 0.5 ? '30 s' : m + ' min')
  const player = useRef<ReturnType<typeof soundscape> | null>(null),
    panel = useRef<HTMLDivElement>(null)
  const item = list[id],
    Icon = icons[id]
  const active = !!item && step >= 0 && step < item.steps.length,
    done = !!item && step === item.steps.length
  const timed = [0, 2, 4, 7, 9].includes(id)
  const limit = item ? (minutes * 60) / item.steps.length : 0
  const running = active && !paused && !hidden
  function save(next: Data) {
    setData(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setError('')
    } catch {
      setError(
        l(
          'Stockage indisponible. Données temporaires.',
          'Storage unavailable. Temporary data only.',
        ),
      )
    }
  }
  function play(kind: number) {
    void player.current?.ctx.close()
    player.current = null
    setSound(kind)
    setAudioError(false)
    if (kind)
      try {
        const p = soundscape(kind, volume, () => setAudioError(true))
        player.current = p
        void (paused ? p.ctx.suspend() : p.ctx.resume()).catch(() =>
          setAudioError(true),
        )
      } catch {
        setSound(0)
        setAudioError(true)
      }
  }
  function open(i: number) {
    play(0)
    select(i)
    if (i >= 0) duration([0, 1, 2, 4].includes(i) ? 1 : list[i].min)
    setStep(-1)
    pause(false)
    tick(0)
    count(0)
    startScore(undefined)
    endScore(undefined)
    write('')
    check([])
    power(50)
  }
  useEffect(
    () => () => {
      void player.current?.ctx.close()
      void narrator.current?.close()
    },
    [],
  )
  useEffect(() => {
    panel.current?.scrollTo(0, 0)
  }, [id, step, filter])
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => {
      tick((x) => x + 1)
      count((x) => x + 1)
    }, 1000)
    return () => clearInterval(timer)
  }, [running, step])
  useEffect(() => {
    if (running && timed && elapsed >= limit) {
      setStep((s) => s + 1)
      tick(0)
    }
  }, [elapsed, limit, running, timed])
  useEffect(() => {
    if (done) {
      void player.current?.ctx.close()
      player.current = null
      setSound(0)
    } else if (player.current) {
      const c = player.current.ctx
      void (running ? c.resume() : c.suspend()).catch(() => setAudioError(true))
    }
  }, [running, done])
  const instruction = item?.steps[step]
  useEffect(() => {
    const ctx = narrator.current
    if (!voice || !running || !ctx) return
    let cancelled = false
    const source = ctx.createBufferSource()
    const url = new URL(
      'guide/' + (en ? 'en' : 'fr') + '/' + id + '-' + step + '.mp3',
      document.baseURI,
    )
    void fetch(url)
      .then((r) => {
        if (!r.ok) throw Error('guide')
        return r.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        if (cancelled) return
        source.buffer = buffer
        source.connect(ctx.destination)
        source.start()
      })
      .catch(() => {
        if (!cancelled) setAudioError(true)
      })
    return () => {
      cancelled = true
      source.disconnect()
    }
  }, [voice, running, id, step, en])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !hidden) onClose()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [hidden, onClose])
  const week = data.history.filter((h) => Date.now() - h.date < 604800000)
  const browsing = filter !== 0 && filter !== 8
  const sections = [
    { key: -1, label: l('Exercices', 'Exercises'), Icon: LayoutGrid },
    { key: 0, label: l('Favoris', 'Favourites'), Icon: Heart },
    { key: 8, label: l('Mon journal', 'My journal'), Icon: NotebookPen },
  ]
  const feelings = [
    [CloudLightning, l('Stress', 'Stress')],
    [BatteryLow, l('Fatigue', 'Fatigue')],
    [HeartPulse, l('Anxiété', 'Anxiety')],
    [CloudRain, l('Découragement', 'Low mood')],
    [Moon, l('Sommeil', 'Sleep')],
    [Leaf, l('Détente', 'Relax')],
  ] as const
  const ids = [
    list.map((_, i) => i),
    data.favorites,
    [0, 1, 2, 6],
    [5, 7, 9],
    [1, 3, 4, 6, 11],
    [8, 10, 6],
    [7, 9],
    [0, 2, 9],
    [8, 0, 5],
    [],
  ][filter + 1]
  const score = done ? after : before
  const clock = (s: number) =>
    Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
  const phase = elapsed % 10
  const stress = (
    <div className="tile">
      <b>
        {l('Stress ', 'Stress ')}
        {done ? l('après', 'after') : l('avant', 'before')} ·{' '}
        {score == null ? l('facultatif', 'optional') : score + '/10'}
      </b>
      <div className="scores">
        {Array.from({ length: 11 }, (_, i) => (
          <button
            key={i}
            aria-pressed={i === score}
            onClick={() =>
              (done ? endScore : startScore)(score === i ? undefined : i)
            }
          >
            {i}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center"
      style={{ display: hidden ? 'none' : undefined }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('header.breathing')}
        className={'bubble ' + (night ? 'night' : '')}
      >
        <header>
          {item && (
            <button aria-label={l('Retour', 'Back')} onClick={() => open(-1)}>
              <ArrowLeft />
            </button>
          )}
          <h2>{t('header.breathing')}</h2>
          <button
            aria-label={l('Mode nuit', 'Night mode')}
            aria-pressed={night}
            onClick={() => setNight(!night)}
          >
            {night ? <Sun /> : <Moon />}
          </button>
          <button aria-label={t('common.close')} onClick={onClose}>
            <X />
          </button>
        </header>
        <div ref={panel} className="bubbleBody">
          {error && <p role="alert">{error}</p>}
          {!item ? (
            <>
              <div
                className="bubbleNav"
                role="group"
                aria-label={t('header.breathing')}
              >
                {sections.map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    aria-pressed={key === -1 ? browsing : filter === key}
                    onClick={() => show(key)}
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
              </div>
              {browsing && (
                <>
                  {today && data.suggest && (
                    <button className="go" onClick={() => open(4)}>
                      {l(
                        'Injection aujourd’hui · Me préparer',
                        'Injection today · Get ready',
                      )}
                    </button>
                  )}
                  {filter === 7 ? (
                    <button className="returnList" onClick={() => show(-1)}>
                      <ArrowLeft size={16} />
                      {l('Tous les exercices', 'All exercises')}
                    </button>
                  ) : (
                    <>
                      <h3 className="moodQuestion">
                        {l(
                          'Comment vous sentez-vous ?',
                          'How are you feeling today?',
                        )}
                      </h3>
                      <div className="moodGrid">
                        {feelings.map(([Symbol, label], index) => (
                          <button
                            key={label}
                            aria-pressed={filter === index + 1}
                            onClick={() =>
                              show(filter === index + 1 ? -1 : index + 1)
                            }
                          >
                            <Symbol size={22} strokeWidth={1.8} />
                            {label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  <button
                    className="hardDay"
                    aria-pressed={filter === 7}
                    onClick={() => show(filter === 7 ? -1 : 7)}
                  >
                    <HeartHandshake size={25} />
                    <span>
                      {l('Une journée difficile ?', 'Having a hard day?')}
                      <small>
                        {l(
                          'Prenez un moment pour vous.',
                          'Take a moment for yourself.',
                        )}
                      </small>
                    </span>
                    <ChevronRight size={18} />
                  </button>
                  <div className="exerciseHeading">
                    <strong>
                      {filter === -1
                        ? l('Tous les exercices', 'All exercises')
                        : l('Pour vous', 'For you')}
                    </strong>
                    {filter > 0 && filter < 7 && (
                      <button onClick={() => show(-1)}>
                        {l('Tout voir', 'See all')}
                      </button>
                    )}
                  </div>
                </>
              )}
              {filter === 0 && !ids.length && (
                <p>
                  {l(
                    'Touchez un cœur pour ajouter un favori.',
                    'Tap a heart to add a favourite.',
                  )}
                </p>
              )}
              {ids.map((i) => {
                const I = icons[i],
                  fav = data.favorites.includes(i)
                return (
                  <div className="tile entry" data-tone={i % 3} key={i}>
                    <button onClick={() => open(i)}>
                      <I />
                      <span>
                        {list[i].title}
                        <small>
                          {i === 0
                            ? '30 s – 10 min'
                            : i === 9
                              ? '5 – 20 min'
                              : '1 – 10 min'}
                        </small>
                      </span>
                    </button>
                    <button
                      aria-label={sections[1].label + ' ' + list[i].title}
                      aria-pressed={fav}
                      onClick={() =>
                        save({
                          ...data,
                          favorites: fav
                            ? data.favorites.filter((x) => x !== i)
                            : [...data.favorites, i],
                        })
                      }
                    >
                      <Heart fill={fav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                )
              })}
              {filter === 8 && (
                <>
                  <h3>{l('7 derniers jours', 'Past 7 days')}</h3>
                  <p>
                    {week.length} {l('séances', 'sessions')} ·{' '}
                    {clock(week.reduce((s, h) => s + h.seconds, 0))} min
                  </p>
                  {data.history.map((h, i) => (
                    <div key={h.date} className="tile">
                      <b>{list[h.id].title}</b>
                      <small>
                        {new Date(h.date).toLocaleString(language)} ·{' '}
                        {clock(h.seconds)}
                      </small>
                      {(h.before != null || h.after != null) && (
                        <p>
                          Stress {h.before ?? '–'} → {h.after ?? '–'} /10
                        </p>
                      )}
                      <p style={{ whiteSpace: 'pre-wrap' }}>{h.note}</p>
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              l(
                                'Supprimer cette séance ?',
                                'Delete this session?',
                              ),
                            )
                          )
                            save({
                              ...data,
                              history: data.history.filter((_, j) => i !== j),
                            })
                        }}
                      >
                        {l('Supprimer', 'Delete')}
                      </button>
                    </div>
                  ))}
                </>
              )}
              {browsing && filter !== 7 && (
                <label>
                  <input
                    type="checkbox"
                    checked={data.suggest}
                    onChange={() => save({ ...data, suggest: !data.suggest })}
                  />
                  {l(
                    'Suggérer la pause injection dans Ma bulle le jour prévu',
                    'Suggest the injection break here on injection day',
                  )}
                </label>
              )}
            </>
          ) : (
            <>
              <div className="hero">
                <Icon />
                <h3>{item.title}</h3>
                {step < 0 ? (
                  <p>
                    {timeLabel(minutes)} · {l('À votre rythme', 'At your pace')}
                  </p>
                ) : done ? (
                  <p>
                    {l('Pause terminée', 'Break complete')} · {clock(seconds)}
                  </p>
                ) : (
                  <>
                    <progress
                      value={step + Math.min(1, elapsed / limit)}
                      max={item.steps.length}
                    />
                    <p>
                      {step + 1} / {item.steps.length} ·{' '}
                      {!timed && l('Temps conseillé · ', 'Suggested time · ')}
                      {clock(Math.max(0, Math.ceil(limit - elapsed)))}
                    </p>
                    {!paused && (
                      <p key={step} className="prompt" aria-live="polite">
                        {instruction}
                      </p>
                    )}
                    {id === 0 && (
                      <div
                        className="orb"
                        style={{
                          animationPlayState: paused ? 'paused' : 'running',
                        }}
                      >
                        {paused
                          ? t('breathing.pause')
                          : phase < 4
                            ? t('breathing.inhale') + ' ' + (4 - phase)
                            : t('breathing.exhale') + ' ' + (10 - phase)}
                      </div>
                    )}
                  </>
                )}
              </div>

              {!active && stress}
              {done ? (
                <>
                  {before != null && after != null && (
                    <p>
                      {l('Évolution', 'Change')} {after - before > 0 ? '+' : ''}
                      {after - before}
                    </p>
                  )}
                  <p>
                    {l(
                      'Enregistrement local uniquement, hors sauvegarde.',
                      'On this device only, excluded from backups.',
                    )}
                  </p>
                  <button
                    className="go"
                    onClick={() => {
                      save({
                        ...data,
                        history: [
                          {
                            id,
                            date: Date.now(),
                            seconds,
                            before,
                            after,
                            note: (id === 5 ? energy + '%\n' : '') + note,
                          },
                          ...data.history,
                        ],
                      })
                      open(-1)
                      show(8)
                    }}
                  >
                    {l('Enregistrer dans mon journal', 'Save to my journal')}
                  </button>
                  <button onClick={() => open(-1)}>
                    {l('Quitter sans enregistrer', 'Leave without saving')}
                  </button>
                </>
              ) : (
                <>
                  {step < 0 && (
                    <div className="chips">
                      {options(id).map((m) => (
                        <button
                          key={m}
                          aria-pressed={minutes === m}
                          onClick={() => duration(m)}
                        >
                          {timeLabel(m)}
                        </button>
                      ))}
                    </div>
                  )}
                  {active && !paused && (
                    <>
                      {id === 3 &&
                        step === 1 &&
                        l(
                          'Affaires essentielles|Toilettes repérées|Carte prête|Plan adaptable',
                          'Essentials packed|Toilets located|Card ready|Flexible plans',
                        )
                          .split('|')
                          .map((s, i) => (
                            <label key={s}>
                              <input
                                type="checkbox"
                                checked={checks.includes(i)}
                                onChange={() =>
                                  check(
                                    checks.includes(i)
                                      ? checks.filter((x) => x !== i)
                                      : [...checks, i],
                                  )
                                }
                              />
                              {s}
                            </label>
                          ))}
                      {id === 5 && step === 0 && (
                        <label>
                          {energy}%
                          <input
                            type="range"
                            value={energy}
                            onChange={(e) => power(+e.target.value)}
                          />
                        </label>
                      )}
                      {[3, 5, 6, 8, 10, 11].includes(id) && (
                        <textarea
                          maxLength={2000}
                          placeholder={l(
                            'Mes notes (facultatif)',
                            'My notes (optional)',
                          )}
                          value={note}
                          onChange={(e) => write(e.target.value)}
                        />
                      )}
                    </>
                  )}
                  {active ? (
                    <div className="controls">
                      <button onClick={() => pause(!paused)}>
                        {paused ? t('breathing.resume') : t('breathing.pause')}
                      </button>
                      <button
                        className={elapsed < limit && timed ? 'skip' : 'go'}
                        disabled={paused}
                        onClick={() => {
                          setStep(step + 1)
                          tick(0)
                        }}
                      >
                        {elapsed < limit && timed
                          ? step + 1 === item.steps.length
                            ? l('Fin anticipée', 'End early')
                            : l('Passer', 'Skip')
                          : step + 1 === item.steps.length
                            ? l('Terminer', 'Finish')
                            : l('Continuer', 'Next')}
                      </button>
                    </div>
                  ) : (
                    <button
                      className="go"
                      onClick={() => {
                        if (voice) enableNarration()
                        if (sound || id === 9) play(sound || 1)
                        setStep(0)
                      }}
                    >
                      {l('Commencer', 'Start')}
                    </button>
                  )}
                  {active && (
                    <button
                      onClick={() => {
                        setStep(0)
                        count(0)
                        tick(0)
                        pause(false)
                      }}
                    >
                      {t('breathing.restart')}
                    </button>
                  )}
                  <div className="tile">
                    <b>{l('Ambiance sonore', 'Soundscape')}</b>
                    <div className="chips">
                      {l(
                        'Silence|Pluie|Forêt|Mer|Forêt & oiseaux',
                        'Silent|Rain|Forest|Sea|Forest & birds',
                      )
                        .split('|')
                        .map((s, i) =>
                          i === 0 && id === 9 && !active ? null : (
                            <button
                              key={s}
                              aria-pressed={
                                sound === i ||
                                (!active && id === 9 && !sound && i === 1)
                              }
                              onClick={() => (active ? play(i) : setSound(i))}
                            >
                              {s}
                            </button>
                          ),
                        )}
                    </div>
                    {(sound !== 0 || id === 9) && (
                      <label>
                        Volume
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step=".01"
                          value={volume}
                          onChange={(e) => {
                            const v = +e.target.value
                            setVolume(v)
                            const p = player.current
                            if (p)
                              p.out.gain.setTargetAtTime(
                                v,
                                p.ctx.currentTime,
                                0.05,
                              )
                          }}
                        />
                      </label>
                    )}
                    {
                      <label>
                        <input
                          type="checkbox"
                          checked={voice}
                          onChange={() => {
                            if (!voice) enableNarration()
                            speak(!voice)
                          }}
                        />
                        {l('Voix guidée', 'Voice guide')}
                      </label>
                    }
                    {audioError && (
                      <p>
                        {l(
                          'Audio indisponible sur cet appareil.',
                          'Audio unavailable on this device.',
                        )}
                      </p>
                    )}
                  </div>
                </>
              )}
              {id === 3 && !done && (
                <>
                  <button
                    onClick={() => {
                      pause(active)
                      onCard()
                    }}
                  >
                    {l('Carte Toilettes & Priorité', 'Toilet priority card')}
                  </button>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=public+toilets"
                    onClick={() => pause(active)}
                  >
                    {l(
                      'Chercher des toilettes sur Google Maps ↗ (en ligne)',
                      'Find toilets on Google Maps ↗ (online)',
                    )}
                  </a>
                </>
              )}
            </>
          )}
          <small>
            {l(
              'Pause bien-être. Arrêtez en cas d’inconfort. Ces exercices ne remplacent pas les soins.',
              'Wellbeing break. Stop if uncomfortable. These exercises do not replace medical care.',
            )}
          </small>
        </div>
      </div>
    </div>
  )
}
