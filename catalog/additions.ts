import type { EntryId } from './registry';

/** The day on which a component came in, for all that were not in the first version. */
export const added: Partial<Record<EntryId, `${number}-${number}-${number}`>> = {
  'card-stack': '2027-01-01',
  'contents-rail': '2027-01-01',
  dial: '2026-12-27',
  gallery: '2026-12-26',
  'hold-button': '2026-12-27',
  knob: '2026-12-27',
  link: '2026-12-26',
  'live-activity': '2027-01-01',
  'page-header': '2026-12-26',
  'rolling-number': '2026-12-27',
  ruler: '2027-01-01',
  signature: '2027-01-01',
  'swipe-list': '2027-01-01',
  'tags-input': '2026-12-26',
  timer: '2026-12-27',
  'week-planner': '2027-01-01',
  wheel: '2027-01-01',
  'work-steps': '2027-01-01',
};

/** A component is new for a month. The day is asked in the browser, so nobody has to end it. */
export function isNew(id: string) {
  const day = added[id as EntryId];
  if (!day) return false;
  const end = new Date(day);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return Date.now() < end.getTime();
}
