/* Motion tokens for `motion` components. Mirrors --dur-* and --ease-* in styles.css. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const

export const DUR = { fast: 0.15, base: 0.25, slow: 0.45, slower: 0.9 } as const

export const SPRING = { type: 'spring', stiffness: 380, damping: 32 } as const

/** Staggered entrance used by page headers: rise(0), rise(1)... */
export const rise = (i: number, distance = 12) => ({
  initial: { opacity: 0, y: distance },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.55, delay: 0.05 * i, ease: EASE_OUT },
})
