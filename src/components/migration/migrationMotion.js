export const migrationMotion = {
  duration: {
    instant: 0.1,
    fast: 0.16,
    normal: 0.24,
    moderate: 0.32,
    celebrate: 0.6,
  },
  easing: {
    standard: [0.2, 0, 0, 1],
    enter: [0, 0, 0.2, 1],
    exit: [0.4, 0, 1, 1],
  },
  spring: {
    pill: { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 },
    sheet: { type: 'spring', stiffness: 360, damping: 36, mass: 1 },
  },
  distance: { step: 16, card: 8 },
  scale: { pressed: 0.97, modalInitial: 0.97 },
};

export const stepSlideVariants = {
  enter: (direction = 1) => ({
    opacity: 0,
    x: direction >= 0 ? migrationMotion.distance.step : -migrationMotion.distance.step,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: migrationMotion.duration.moderate,
      ease: migrationMotion.easing.enter,
    },
  },
  exit: (direction = 1) => ({
    opacity: 0,
    x: direction >= 0 ? -migrationMotion.distance.step : migrationMotion.distance.step,
    transition: {
      duration: migrationMotion.duration.fast,
      ease: migrationMotion.easing.exit,
    },
  }),
};

export const tabFadeVariants = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: migrationMotion.duration.normal,
      ease: migrationMotion.easing.enter,
    },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: {
      duration: migrationMotion.duration.fast,
      ease: migrationMotion.easing.exit,
    },
  },
};

export const modalPanelVariants = {
  initial: { opacity: 0, scale: migrationMotion.scale.modalInitial, y: 16 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: migrationMotion.spring.sheet,
  },
  exit: {
    opacity: 0,
    scale: migrationMotion.scale.modalInitial,
    y: 12,
    transition: {
      duration: migrationMotion.duration.fast,
      ease: migrationMotion.easing.exit,
    },
  },
};

export const extractApiError = (err, fallback = 'Something went wrong. Please try again.') => {
  const data = err?.response?.data;
  if (typeof data?.error === 'string' && data.error.trim()) return data.error;
  if (typeof data?.detail === 'string' && data.detail.trim()) return data.detail;
  if (typeof data?.message === 'string' && data.message.trim()) return data.message;
  if (typeof err?.message === 'string' && err.message.trim()) return err.message;
  return fallback;
};
