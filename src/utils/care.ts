import { isOralTreatment } from './treatment'
export type Route = 'injection' | 'infusion' | 'oral'
export type Role = 'self' | 'helper' | 'parent'
export interface Care {
  route: Route
  role: Role
  time?: string
  facility?: string
  unit?: string
  phone?: string
  week?: boolean
}
export function readCare(value: unknown, name: string): Care {
  const v = (value && typeof value === 'object' ? value : {}) as Partial<Care>
  const text = (s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 120) : '')
  return {
    route:
      v.route === 'infusion' || v.route === 'oral' || v.route === 'injection'
        ? v.route
        : isOralTreatment(name)
          ? 'oral'
          : 'injection',
    role: v.role === 'parent' || v.role === 'helper' ? v.role : 'self',
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(text(v.time)) ? text(v.time) : '',
    facility: text(v.facility),
    unit: text(v.unit),
    phone: text(v.phone),
    week: v.week === true,
  }
}
export const routeOf = (s: { treatmentName: string; care?: Care }) =>
  s.care?.route ?? (isOralTreatment(s.treatmentName) ? 'oral' : 'injection')
export const infusionInfo = (c?: Care) => [c?.time, c?.facility, c?.unit].filter(Boolean).join(' · ')
export const careLabel = (role: Role, en: boolean) =>
  role === 'parent'
    ? en
      ? 'I manage care for my child'
      : 'Je suis le parent d’un enfant malade'
    : role === 'helper'
      ? en
        ? 'I support a loved one'
        : 'J’accompagne un proche'
      : en
        ? 'I am the patient'
        : 'Je suis le patient'
export const routeLabel = (route: Route, en: boolean) =>
  route === 'infusion'
    ? en
      ? 'IV infusion'
      : 'Perfusion IV'
    : route === 'oral'
      ? en
        ? 'Oral'
        : 'Voie orale'
      : en
        ? 'Injection'
        : 'Injection'
