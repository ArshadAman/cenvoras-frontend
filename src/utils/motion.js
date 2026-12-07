/**
 * Cenvora Precision Obsidian Motion System
 *
 * Bridges DESIGN.md operational speed (80ms-150ms) with Apple HIG physical
 * continuity: GPU-composited properties only (opacity, transform),
 * critically/near-critically damped springs (no playful bounce), and
 * full reduced-motion compatibility via <MotionConfig reducedMotion="user">.
 */

export const MOTION_DURATION = {
  instant: 0.08,    // 80ms  - tactile press, hover feedback
  fast: 0.12,       // 120ms - popovers, tooltips, list highlights, fade-in
  standard: 0.15,   // 150ms - modals, command palette, operational panels
  deliberate: 0.22, // 220ms - larger mobile drawers
};

/**
 * Lead Operations Motion Tokens (Section 8.8 & 8.9)
 * Restrained 70% functional / 20% expressive / 10% decorative motion.
 * GPU-only (transform & opacity); reduced-motion safe.
 */
export const LEAD_OPS_DURATION = {
  instant: 0.1,      // 100ms - button press
  fast: 0.16,        // 160ms - toggles, lock icon
  normal: 0.25,      // 250ms - dropdowns, tooltips
  moderate: 0.35,    // 350ms - drawers, modals
  celebration: 0.75, // 750ms - 25/25 approval & 150/150 call milestone
};

export const LEAD_OPS_EASE = {
  standard: [0.2, 0, 0, 1],
  enter: [0, 0, 0.2, 1],
  exit: [0.4, 0, 1, 1],
};

export const LEAD_OPS_SPRING = {
  // Quick call-outcome pills, stage completion toggles, Manager Lock switch
  responsive: {
    type: 'spring',
    stiffness: 420,
    damping: 30,
    mass: 0.8,
  },
  // Lead detail slide-over drawer, Campaign tab indicator
  smooth: {
    type: 'spring',
    stiffness: 300,
    damping: 32,
    mass: 1,
  },
  // Mobile bottom sheets (zero distracting bounce)
  sheet: {
    type: 'spring',
    stiffness: 340,
    damping: 36,
  },
};

export const drawerSlideVariants = {
  hidden: { opacity: 0, x: '100%' },
  visible: {
    opacity: 1,
    x: 0,
    transition: LEAD_OPS_SPRING.smooth,
  },
  exit: {
    opacity: 0,
    x: '100%',
    transition: { duration: LEAD_OPS_DURATION.fast, ease: LEAD_OPS_EASE.exit },
  },
};

export const sheetSlideVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: LEAD_OPS_SPRING.sheet,
  },
  exit: {
    opacity: 0,
    y: 16,
    transition: { duration: LEAD_OPS_DURATION.fast, ease: LEAD_OPS_EASE.exit },
  },
};

export const modalScrimVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.18, ease: LEAD_OPS_EASE.enter },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.14, ease: LEAD_OPS_EASE.exit },
  },
};

export const modalPanelVariants = {
  hidden: { opacity: 0, scale: 0.96, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      type: 'spring',
      stiffness: 360,
      damping: 32,
      mass: 0.9,
    },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: 8,
    transition: { duration: 0.14, ease: LEAD_OPS_EASE.exit },
  },
};

/** Staggered entrance capped at first 8 visible rows */
export const getStaggerRowTransition = (index, prefersReduced = false) => {
  if (prefersReduced) return { duration: 0 };
  const cappedIndex = Math.min(index, 7);
  return {
    duration: LEAD_OPS_DURATION.fast,
    delay: cappedIndex * 0.03,
    ease: LEAD_OPS_EASE.enter,
  };
};

export const MOTION_EASE = {
  // Deceleration curve for elements entering the interface
  out: [0.16, 1, 0.3, 1],
  // Acceleration curve for elements leaving the interface
  in: [0.4, 0, 1, 1],
  // Symmetric curve for stateful toggles and sidebar transitions
  inOut: [0.22, 1, 0.36, 1],
};

export const MOTION_SPRING = {
  // Crisp, zero-overshoot tactile response for small interactive surfaces
  responsive: {
    type: 'spring',
    stiffness: 550,
    damping: 38,
    mass: 0.7,
  },
  // Authoritative, critically-damped entrance for modals and dialogs
  modal: {
    type: 'spring',
    stiffness: 480,
    damping: 36,
    mass: 0.8,
  },
  // Weightier slide for full-height drawers
  drawer: {
    type: 'spring',
    stiffness: 420,
    damping: 38,
    mass: 0.9,
  },
};

export const backdropVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.out },
  },
  exit: {
    opacity: 0,
    transition: { duration: MOTION_DURATION.instant, ease: MOTION_EASE.in },
  },
};

export const modalSurfaceVariants = {
  hidden: {
    opacity: 0,
    scale: 0.97,
    y: 8,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: MOTION_SPRING.modal,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: 4,
    transition: { duration: MOTION_DURATION.instant, ease: MOTION_EASE.in },
  },
};

export const commandPaletteVariants = {
  hidden: {
    opacity: 0,
    scale: 0.97,
    y: -6,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: MOTION_SPRING.responsive,
  },
  exit: {
    opacity: 0,
    scale: 0.98,
    y: -4,
    transition: { duration: MOTION_DURATION.instant, ease: MOTION_EASE.in },
  },
};

export const popoverVariants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.out },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: MOTION_DURATION.instant, ease: MOTION_EASE.in },
  },
};
