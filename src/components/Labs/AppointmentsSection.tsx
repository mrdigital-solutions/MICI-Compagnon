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
export function AppointmentsSection({ compact = false }: { compact?: boolean }) {
  const { t, tn } = useI18n();
  const premium = usePremium();
  const settings = useLiveQuery(() => db.settings.get("default"), []);
  const records = useMemo(() => settings?.appointments ?? [], [settings]);
  const today = getTodayKey();
  const [draft, setDraft] = useState<Draft | null>(null);

  const upcoming = useMemo(
    () =>
      records
        .filter((a) => a.date >= today)
        .sort((a, b) => sortKey(a).localeCompare(sortKey(b))),
    [records, today],
  );
  const past = useMemo(
    () =>
      records
        .filter((a) => a.date < today)
        .sort((a, b) => sortKey(b).localeCompare(sortKey(a))),
    [records, today],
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
        className={`p-3 rounded-2xl border ${
          isPast
            ? "bg-slate-50/60 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800 opacity-75"
            : "bg-teal-50/50 dark:bg-teal-950/20 border-teal-200/60 dark:border-teal-900/50"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {t(`appt.kind.${a.kind}`)}
              {a.label && (
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  {" "}
                  · {a.label}
                </span>
              )}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 first-letter:uppercase">
              {formatDate(a.date, {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              {a.time && ` ${t("appt.at", { time: a.time })}`}
            </p>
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
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            {!isPast && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-600 text-white">
                {days === 0 ? t("common.today") : tn("common.inDays", days)}
              </span>
            )}
            <div className="flex items-center gap-0.5">
              {!isPast && a.reminder && premium && (
                <Bell
                  className="w-3.5 h-3.5 mx-1 text-teal-600 dark:text-teal-400"
                  aria-label={t("appt.reminder")}
                />
              )}
              {premium && (
                <button
                  type="button"
                  onClick={() => edit(a)}
                  aria-label={t("appt.edit")}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void save(records.filter((r) => r.id !== a.id))}
                aria-label={t("appt.delete")}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </li>
    );
  }

  return (
    <section className="rounded-3xl bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border border-white/90 dark:border-slate-800 p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("appt.title")}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t("appt.subtitle")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            premium
              ? setDraft((d) => (d ? null : emptyDraft(today)))
              : openPaywall("appointments")
          }
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0"
        >
          <Plus className="w-4 h-4" />
          {t("appt.add")}
          {!premium && <PremiumBadge />}
        </button>
      </div>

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

      {records.length === 0 || (compact && upcoming.length === 0) ? (
        premium ? (
          <p className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
            {t("appt.empty")}
          </p>
        ) : (
          <PremiumLock feature="appointments" compact preview={<AppointmentsPreview />} />
        )
      ) : (
        <div className="space-y-3">
          {upcoming.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {t("appt.upcoming")}
              </p>
              <ul className="space-y-2">
                {upcoming.map((a) => renderItem(a, false))}
              </ul>
            </div>
          )}
          {/* Sur le Calendrier (compact) : seulement les prochains ; l'historique est dans Bilans */}
          {!compact && past.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t("appt.past")}
              </p>
              <ul className="space-y-2">
                {past.slice(0, 10).map((a) => renderItem(a, true))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
