import type { Timetable } from '../parser/types'

/** Where the shared library lives. Same origin by default (/api), or set VITE_API_URL. */
const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '') + '/api/library'

export interface LibraryEntry {
  id: string
  institution?: string
  title: string
  subtitle?: string
  kind: 'exam' | 'class'
  status: 'draft' | 'final' | 'unknown'
  units: number
  from: string
  to: string
  addedAt: string
  opens: number
}

export async function searchLibrary(q: string, signal?: AbortSignal): Promise<LibraryEntry[]> {
  const r = await fetch(`${API}?q=${encodeURIComponent(q)}`, { signal })
  if (!r.ok) throw new Error('library')
  return (await r.json()).timetables
}

export async function getFromLibrary(id: string): Promise<Timetable> {
  const r = await fetch(`${API}/${id}`)
  if (!r.ok) throw new Error('library')
  return r.json()
}

export async function shareToLibrary(tt: Timetable): Promise<{ existed: boolean; kept?: 'existing'; replaced?: number }> {
  const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(tt) })
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'library')
  return r.json()
}

const SHARED = 'eratibu:shared'
export const isShared = (id: string) => (JSON.parse(localStorage.getItem(SHARED) ?? '[]') as string[]).includes(id)
export const markShared = (id: string) => localStorage.setItem(SHARED, JSON.stringify([...new Set([...(JSON.parse(localStorage.getItem(SHARED) ?? '[]') as string[]), id])]))
