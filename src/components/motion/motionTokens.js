/**
 * Calibrated Apple-HIG-inspired motion tokens for Cenvora.
 * - SPRING_SNAPPY: Operational controls, modals, drawers, tabs (fast settle, no bounce)
 * - SPRING_EXPRESSIVE: Mascot, onboarding, milestone celebrations (warm, tactile)
 * - EASE_SMOOTH: Cross-fades, skeleton-to-content reveals, route transitions
 */
export const SPRING_SNAPPY = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_EXPRESSIVE = {
  type: 'spring',
  stiffness: 320,
  damping: 22,
  mass: 0.9,
};

export const EASE_SMOOTH = [0.22, 1, 0.36, 1];
