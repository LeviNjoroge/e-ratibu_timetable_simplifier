export type TimetableKind = 'exam' | 'class'
export type TimetableStatus = 'draft' | 'final' | 'unknown'

export interface Session {
  unit: string
  /** ISO date, YYYY-MM-DD; empty for weekly sessions */
  date: string
  /** weekly sessions: 1 = Monday ... 7 = Sunday */
  day?: number
  /** 24h HH:MM */
  start: string
  end: string
  rooms: string[]
  venue?: string
  /** e.g. school qualifiers like SANRM */
  tags: string[]
  online?: boolean
  note?: string
  /** other units sitting the same paper in the same cell, e.g. BCOM 240 for BBAM 240 */
  with: string[]
}

export interface UnitEntry {
  code: string
  sessions: Session[]
  /** set when a unit shows up in more than one slot */
  multiSlot?: boolean
}

export interface Timetable {
  id: string
  title: string
  subtitle?: string
  institution?: string
  kind: TimetableKind
  status: TimetableStatus
  source: { name: string; pages: number; hash: string }
  parsedAt: string
  units: UnitEntry[]
  /** free-text notes printed on the timetable */
  notices: string[]
  warnings: string[]
}

export interface TextItem {
  str: string
  /** left edge, PDF points, origin bottom-left */
  x: number
  /** baseline */
  y: number
  w: number
  h: number
  /** true for text drawn rotated 90deg (sideways labels) */
  vertical: boolean
  /** for vertical items: span along the y axis */
  y0: number
  y1: number
  /** horizontal extent of the table cell the text was drawn in, when the PDF clips text to cells */
  cell?: { x0: number; x1: number }
}

export interface PageText {
  index: number
  width: number
  height: number
  items: TextItem[]
}
