import type { Timetable } from '../src/parser/types'
type TT = Pick<Timetable, 'units' | 'institution' | 'kind' | 'status' | 'parsedAt' | 'title'> & { subtitle?: string }
export function canonical(tt: TT): string
export function dateRange(tt: TT): { from: string; to: string }
export function isSimilar(a: TT, b: TT): boolean
export function newer<T extends TT>(a: T, b: T): T

export function termOf(tt: { title?: string; subtitle?: string }): string
