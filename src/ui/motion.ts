export const easeEnter = [0.22, 1, 0.36, 1] as const
export const ease = [0.2, 0.8, 0.2, 1] as const

export const screen = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.32, ease: easeEnter } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.16, ease } },
}
