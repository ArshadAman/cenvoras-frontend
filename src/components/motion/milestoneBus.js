export const MILESTONE_EVENT = 'cenvora:milestone';
const STORAGE_PREFIX = 'cenvora_milestone_';

/**
 * Fires a one-time celebratory milestone toast/card if not previously seen.
 */
export function triggerMilestone(id, title, subtitle) {
  if (!id || typeof window === 'undefined') return false;
  const key = `${STORAGE_PREFIX}${id}`;
  if (localStorage.getItem(key)) return false;
  localStorage.setItem(key, '1');
  window.dispatchEvent(
    new CustomEvent(MILESTONE_EVENT, { detail: { id, title, subtitle } })
  );
  return true;
}
