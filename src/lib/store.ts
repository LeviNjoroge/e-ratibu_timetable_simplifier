import { get, set, del, keys } from 'idb-keyval'
import type { Timetable } from '../parser/types'
import { defaultReminders, type Plan } from './model'
import { canonical, isSimilar, newer } from '../../shared/similar.mjs'

const TT = 'tt:'
const PLAN = 'plan:'

export async function saveTimetable(tt: Timetable) {
  await set(TT + tt.id, tt)
}
export const loadTimetable = (id: string) => get<Timetable>(TT + id)

export async function listSaved(): Promise<{ tt: Timetable; plan: Plan | undefined }[]> {
  const ks = (await keys()).filter((k) => String(k).startsWith(PLAN))
  const out: { tt: Timetable; plan: Plan | undefined }[] = []
  for (const k of ks) {
    const plan = await get<Plan>(k)
    if (!plan) continue
    const tt = await loadTimetable(plan.ttId)
    if (tt) out.push({ tt, plan })
  }
  return out.sort((a, b) => (b.plan?.updatedAt ?? '').localeCompare(a.plan?.updatedAt ?? ''))
}

export async function loadPlan(ttId: string): Promise<Plan> {
  return (await get<Plan>(PLAN + ttId)) ?? { ttId, picks: {}, reminders: defaultReminders(), updatedAt: new Date().toISOString() }
}
export async function savePlan(plan: Plan) {
  await set(PLAN + plan.ttId, { ...plan, updatedAt: new Date().toISOString() })
}
export async function forget(ttId: string) {
  await del(PLAN + ttId)
  await del(TT + ttId)
}

export async function allTimetables(): Promise<Timetable[]> {
  const ks = (await keys()).filter((k) => String(k).startsWith(TT))
  const out: Timetable[] = []
  for (const k of ks) {
    const t = await get<Timetable>(k)
    if (t) out.push(t)
  }
  return out
}

export type Dedupe =
  | { kind: 'new' }
  | { kind: 'same'; existing: Timetable }
  | { kind: 'older'; existing: Timetable }
  | { kind: 'replaces'; previous: Timetable[] }

/** How a timetable relates to the ones already on this device. Two similar timetables are never both kept. */
export async function dedupe(tt: Timetable): Promise<Dedupe> {
  const saved = (await allTimetables()).filter((t) => t.id !== tt.id)
  const text = canonical(tt)
  const same = saved.find((t) => canonical(t) === text)
  if (same) return { kind: 'same', existing: same }
  const similar = saved.filter((t) => isSimilar(tt, t))
  const better = similar.find((t) => newer(tt, t) === t)
  if (better) return { kind: 'older', existing: better }
  return similar.length ? { kind: 'replaces', previous: similar } : { kind: 'new' }
}
