type P = { size?: number }
const base = (size = 18) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true })

export const Mark = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <rect x="3" y="2.5" width="14" height="18" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <rect x="7" y="5.5" width="14" height="16" rx="2.5" fill="var(--accent)" />
    <path d="M10 10.5h8M10 14h5" stroke="var(--accent-ink)" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)
export const ArrowRight = (p: P) => <svg {...base(p.size)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>
export const ArrowLeft = (p: P) => <svg {...base(p.size)}><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
export const Check = (p: P) => <svg {...base(p.size ?? 14)} strokeWidth={2.6}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
export const Close = (p: P) => <svg {...base(p.size ?? 14)} strokeWidth={2.2}><path d="M6 6l12 12M18 6L6 18" /></svg>
export const Search = (p: P) => <svg {...base(p.size ?? 20)}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
export const Upload = (p: P) => <svg {...base(p.size ?? 24)}><path d="M12 15V4M7 9l5-5 5 5" /><path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></svg>
export const Calendar = (p: P) => <svg {...base(p.size)}><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
export const Share = (p: P) => <svg {...base(p.size)}><path d="M12 4v11M7.5 8.5L12 4l4.5 4.5" /><path d="M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5" /></svg>
export const Pencil = (p: P) => <svg {...base(p.size)}><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
export const Alert = (p: P) => <svg {...base(p.size)}><path d="M12 4l9 16H3l9-16z" /><path d="M12 10v4M12 17.2v.1" /></svg>
export const Chevron = (p: P) => <svg {...base(p.size ?? 14)}><path d="M9 6l6 6-6 6" /></svg>
export const Plus = (p: P) => <svg {...base(p.size ?? 16)}><path d="M12 5v14M5 12h14" /></svg>
export const Trash = (p: P) => <svg {...base(p.size ?? 16)}><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" /></svg>
export const Table = (p: P) => <svg {...base(p.size)}><rect x="3.5" y="4.5" width="17" height="15" rx="2.5" /><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10" /></svg>
