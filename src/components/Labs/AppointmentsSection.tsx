import {
  Bell,
  CalendarClock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { db } from "../../db/database";
import { quickWrite } from "../../db/dbHealth";
import { useI18n } from "../../i18n";
import {
  APPOINTMENT_GROUPS,
  type Appointment,
  type AppointmentKind,
} from "../../types";
import { diffDays, formatDate, getTodayKey } from "../../utils/dateUtils";
import { newId } from "../../utils/id";
import { openPaywall, usePremium } from "../../utils/premium";
import { PremiumBadge, PremiumLock } from "../Premium/PremiumLock";
import { AppointmentsPreview } from "../Premium/PremiumPreviews";

const INPUT =
  "w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white";

interface Draft {
  id?: string;
  kind: AppointmentKind;
  label: string;
  date: string;
  time: string;
  place: string;
  notes: string;
  reminder: boolean;
}

function emptyDraft(today: string): Draft {
  return {
    kind: "gastro",
    label: "",
    date: today,
    time: "",
    place: "",
    notes: "",
    reminder: true,
  };
}

function sortKey(a: Appointment): string {
  return a.date + (a.time ?? "");
}

/**
 * Examens et rendez-vous (Premium) : coloscopie, IRM, prise de sang, consultations…
 * Sans Premium, les rendez-vous déjà saisis restent visibles (jamais de données enfermées).
 */
export function AppointmentsSection() {
  const { t, tn, language } = useI18n();
  const fr = language === "fr";
  const [more, setMore] = useState(false);
  const [menu, toggle] = useState(false);
  const [quick, setQuick] = useState<{
    gastro: string;
    lab: string;
    remind: boolean;
  } | null>(null);
  const openQuick = () => {
    setDraft(null);
    toggle(false);
    setQuick({
      remind: settings?.quickReminders === true,
      gastro: settings?.nextDoctorAppointment ?? "",
      lab: settings?.nextLabDate ?? "",
    });
  };
  const premium = usePremium();
  const settings = useLiveQuery(() => db.settings.get("default"), []);
  const records = useMemo(() => settings?.appointments ?? [], [settings]);
  const today = getTodayKey();
  const [draft, setDraft] = useState<Draft | null>(null);

  const simple = useMemo(() => {
    const items: Appointment[] = [];
    if (settings?.nextDoctorAppointment)
      items.push({
        id: "quick-gastro",
        kind: "gastro",
        date: settings.nextDoctorAppointment,
        reminder: settings.quickReminders === true,
      });
    if (settings?.nextLabDate)
      items.push({
        id: "quick-lab",
        kind: "prise_de_sang",
        date: settings.nextLabDate,
        reminder: settings.quickReminders === true,
      });
    return items;
  }, [settings]);
  const all = useMemo(() => [...simple, ...records], [simple, records]);
  const upcoming = useMemo(
    () =>
      all
        .filter((a) => a.date >= today)
        .sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
    [all, today],
  );
  const past = useMemo(
    () =>
      all
        .filter((a) => a.date < today)
        .sort((a, b) => sortKey(b).localeCompare(sortKey(a))),
    [all, today],
  );

  async function save(next: Appointment[]) {
    return quickWrite(() =>
      db.settings.update("default", { appointments: next }),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return;
    const item: Appointment = {
      id: draft.id ?? newId(),
      kind: draft.kind,
      label: draft.label.trim() || undefined,
      date: draft.date,
      time: /^\d{2}:\d{2}$/.test(draft.time) ? draft.time : undefined,
      place: draft.place.trim() || undefined,
      notes: draft.notes.trim() || undefined,
      reminder: draft.reminder,
    };
    const next = draft.id
      ? records.map((a) => (a.id === draft.id ? item : a))
      : [...records, item];
    if (await save(next)) setDraft(null);
  }

  function edit(a: Appointment) {
    setDraft({
      id: a.id,
      kind: a.kind,
      label: a.label ?? "",
      date: a.date,
      time: a.time ?? "",
      place: a.place ?? "",
      notes: a.notes ?? "",
      reminder: a.reminder,
    });
  }

  function renderItem(a: Appointment, isPast: boolean) {
    const days = diffDays(today, a.date);
    return (
      <li
        key={a.id}
        className="border-t border-slate-100 dark:border-slate-700"
      >
        <details>
          <summary className="cursor-pointer py-2 flex items-center justify-between gap-2">
            <span className="min-w-0">
              <strong className="block text-sm truncate">
                {t(`appt.kind.${a.kind}`)}
                {a.label && " · " + a.label}
              </strong>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {formatDate(a.date, {
                  day: "numeric",
                  month: "short",
                  year:
                    isPast || today.slice(0, 4) !== a.date.slice(0, 4)
                      ? "numeric"
                      : undefined,
                })}
                {a.time && " · " + a.time}
              </span>
            </span>
            <span className="flex items-center gap-2 shrink-0">
              {!isPast && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-600 text-white">
                  {days === 0 ? t("common.today") : tn("common.inDays", days)}
                </span>
              )}
              ⌄
            </span>
          </summary>
          <div className="pb-2">
            {a.place && (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <MapPin className="w-3 h-3 shrink-0" />
                {a.place}
              </p>
            )}
            {a.notes && (
              <p className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400 whitespace-pre-line">
                {a.notes}
              </p>
            )}
            {!isPast && (
              <p className="text-xs">
                {a.reminder && (simple.includes(a) || premium)
                  ? t("appt.reminder")
                  : fr
                    ? "Rappels désactivés"
                    : "Reminders off"}
              </p>
            )}
            <div className="flex items-center gap-0.5">
              {!isPast && a.reminder && (premium || simple.includes(a)) && (
                <Bell
                  className="w-3.5 h-3.5 mx-1 text-teal-600 dark:text-teal-400"
                  aria-label={t("appt.reminder")}
                />
              )}
              {(premium || simple.includes(a)) && (
                <button
                  type="button"
                  onClick={() => (simple.includes(a) ? openQuick() : edit(a))}
                  aria-label={t("appt.edit")}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (
                    !confirm(
                      fr
                        ? "Supprimer ce rendez-vous ?"
                        : "Delete this appointment?",
                    )
                  )
                    return;
                  if (simple.includes(a)) {
                    setQuick(null);
                    void quickWrite(() =>
                      db.settings.update(
                        "default",
                        a.kind === "gastro"
                          ? { nextDoctorAppointment: undefined }
                          : { nextLabDate: undefined },
                      ),
                    );
                  } else {
                    if (draft?.id === a.id) setDraft(null);
                    void save(records.filter((r) => r.id !== a.id));
                  }
                }}
                aria-label={t("appt.delete")}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </details>
      </li>
    );
  }

  return (
    <section
      id="appointments"
      style={{ scrollMarginTop: 200 }}
      className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-2"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("appt.title")}
            </h3>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={menu || !!draft || !!quick}
          aria-label={t("appt.add")}
          onClick={() => {
            if (draft || quick) {
              setDraft(null);
              setQuick(null);
              toggle(false);
            } else toggle(!menu);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>
      {menu && (
        <div className="space-y-2 rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
          <button
            type="button"
            className="w-full text-left text-xs font-bold text-teal-700 dark:text-teal-300"
            aria-expanded={!!quick}
            onClick={() => (quick ? setQuick(null) : openQuick())}
          >
            {fr
              ? "Dates rapides · Gastro et prise de sang"
              : "GI visit and blood test"}{" "}
            {quick ? "−" : "+"}
          </button>
          <button
            className="flex items-center gap-2 text-xs font-bold py-2"
            onClick={() => {
              toggle(false);
              if (premium) setDraft(emptyDraft(today));
              else openPaywall("appointments");
            }}
          >
            {fr ? "Rendez-vous détaillé ou examen" : "Detailed visit or test"}
            {!premium && <PremiumBadge />}
          </button>
        </div>
      )}
      {quick && (
        <form
          className="space-y-2 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await quickWrite(() =>
                db.settings.update("default", {
                  nextDoctorAppointment: quick.gastro || undefined,
                  quickReminders: quick.remind,
                  nextLabDate: quick.lab || undefined,
                }),
              )
            )
              setQuick(null);
          }}
        >
          {(["gastro", "lab"] as const).map((k) => (
            <label key={k} className="block text-xs font-semibold">
              {k === "gastro"
                ? t("settings.nextGastro")
                : t("settings.nextBloodTest")}
              <input
                type="date"
                className="mt-1 block w-full min-w-0 p-2 rounded-lg bg-white dark:bg-slate-900"
                value={quick[k]}
                onChange={(e) => setQuick({ ...quick, [k]: e.target.value })}
              />
            </label>
          ))}
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={quick.remind}
              onChange={(e) => setQuick({ ...quick, remind: e.target.checked })}
            />
            {fr
              ? "Rappels Android pour les deux dates, la veille et le jour J"
              : "Android reminders for both dates, day before and same day"}{" "}
            ({settings?.reminderHour || "09:00"})
          </label>
          <button
            type="submit"
            className="p-2 rounded-xl bg-teal-700 text-sm text-white"
          >
            {fr ? "Enregistrer les dates" : "Save dates"}
          </button>
        </form>
      )}
      {draft && premium && (
        <form
          onSubmit={handleSubmit}
          className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2.5"
        >
          <label className="block text-[11px] font-semibold text-slate-500">
            {t("appt.kind")}
            <select
              value={draft.kind}
              onChange={(e) =>
                setDraft({ ...draft, kind: e.target.value as AppointmentKind })
              }
              className={`${INPUT} mt-1 font-semibold`}
            >
              {APPOINTMENT_GROUPS.map((group) => (
                <optgroup key={group.id} label={t(`appt.group.${group.id}`)}>
                  {group.kinds.map((k) => (
                    <option key={k} value={k}>
                      {t(`appt.kind.${k}`)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <input
            type="text"
            value={draft.label}
            onChange={(e) => setDraft({ ...draft, label: e.target.value })}
            placeholder={t("appt.label")}
            className={INPUT}
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[11px] font-semibold text-slate-500">
              {t("appt.date")}
              <input
                type="date"
                required
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                className={`${INPUT} mt-1 font-semibold`}
              />
            </label>
            <label className="block text-[11px] font-semibold text-slate-500">
              {t("appt.time")}
              <input
                type="time"
                value={draft.time}
                onChange={(e) => setDraft({ ...draft, time: e.target.value })}
                className={`${INPUT} mt-1 font-semibold`}
              />
            </label>
          </div>
          <input
            type="text"
            value={draft.place}
            onChange={(e) => setDraft({ ...draft, place: e.target.value })}
            placeholder={t("appt.place")}
            className={INPUT}
          />
          <textarea
            rows={2}
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            placeholder={t("appt.notes")}
            className={INPUT}
          />
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={draft.reminder}
              onChange={(e) =>
                setDraft({ ...draft, reminder: e.target.checked })
              }
              className="w-4 h-4 accent-teal-600"
            />
            {t("appt.reminder")}
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="flex-1 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              className="flex-1 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold"
            >
              {t("appt.save")}
            </button>
          </div>
        </form>
      )}

      {all.length === 0 ? (
        premium ? (
          <p className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
            {t("appt.empty")}
          </p>
        ) : (
          <PremiumLock
            feature="appointments"
            compact
            preview={<AppointmentsPreview />}
          />
        )
      ) : (
        <div className="space-y-3">
          {upcoming.length > 0 && (
            <div className="space-y-2">
              <ul className="space-y-0">
                {upcoming
                  .slice(0, more ? undefined : 2)
                  .map((a) => renderItem(a, false))}
              </ul>
            </div>
          )}
          {upcoming.length > 2 && (
            <button
              type="button"
              className="w-full text-sm font-bold text-teal-700 dark:text-teal-300 py-2"
              aria-expanded={more}
              onClick={() => setMore(!more)}
            >
              {more
                ? fr
                  ? "Réduire"
                  : "Show less"
                : (fr ? "Voir tous les rendez-vous" : "All appointments") +
                  " (" +
                  upcoming.length +
                  ")"}
            </button>
          )}
          {past.length > 0 && (
            <details>
              <summary className="text-sm cursor-pointer font-semibold">
                {t("appt.past")} ({past.length})
              </summary>
              <ul className="mt-2 space-y-2">
                {past.map((a) => renderItem(a, true))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
