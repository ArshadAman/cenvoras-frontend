/**
 * Apple-level Motion Engineering tokens for Cenvora CRM.
 * Strictly animates GPU-composited properties (transform, opacity) at 60/120fps.
 */

export const CRM_MOTION = {
  instant: { duration: 0.08, ease: [0.2, 0, 0, 1] },
  fast: { duration: 0.16, ease: [0.2, 0, 0, 1] },
  standard: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
  deliberate: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },

  springResponsive: { type: 'spring', stiffness: 520, damping: 32, mass: 0.8 },
  springSoft: { type: 'spring', stiffness: 360, damping: 30, mass: 0.9 },
  springHeavy: { type: 'spring', stiffness: 300, damping: 34, mass: 1.1 },
}

export const TAP_FEEDBACK = {
  whileTap: { scale: 0.97 },
  transition: CRM_MOTION.springResponsive,
}

export const DRAWER_RIGHT_VARIANTS = {
  initial: { x: '100%', opacity: 0.92 },
  animate: { x: 0, opacity: 1, transition: CRM_MOTION.springHeavy },
  exit: { x: '100%', opacity: 0.92, transition: CRM_MOTION.fast },
}

export const SHEET_BOTTOM_VARIANTS = {
  initial: { y: '100%', opacity: 0.95 },
  animate: { y: 0, opacity: 1, transition: CRM_MOTION.springHeavy },
  exit: { y: '100%', opacity: 0.95, transition: CRM_MOTION.fast },
}

export const CROSS_SLIDE_VARIANTS = {
  initial: { x: 24, opacity: 0 },
  animate: { x: 0, opacity: 1, transition: CRM_MOTION.standard },
  exit: { x: -24, opacity: 0, transition: CRM_MOTION.fast },
}

export const CARD_ENTER = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: CRM_MOTION.standard,
}

export const staggerDelay = (index) => ({
  ...CRM_MOTION.standard,
  delay: Math.min(index, 8) * 0.03,
})
