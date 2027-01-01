import { enhanceWith, type BehaviorList } from './enhance.js';
import { awaitLate } from './late.js';

export { isLate } from './late.js';
export { joinTags, splitTags } from './advanced-forms/tag-list.js';
// React writes the text of a date on the server, as the browser does here.
export { daysText, exampleOf, isoText, lettersOf, sizeOf } from './advanced-forms/day-text.js';
// The first face of a timer too.
export { startsWithOne, timerFace, timerMarks } from './insights/timer-face.js';
export { dialText } from './insights/dial-text.js';
// And the days, the hours and the places of a week.
export {
  dayAfter,
  daysAround,
  isDayShown,
  lanesOf,
  minutesOf,
  opensWeek,
  seen,
  weekdayOf,
  weekLike,
  weekText,
} from './rich/week-layout.js';

/** As enhanceWith(), below an element that React has rendered, where a part can still be late. */
export function enhanceHydrated(behaviors: BehaviorList, root: Element): () => void {
  const stopWaiting = awaitLate(root);
  const stop = enhanceWith(behaviors, root);
  return () => {
    stop();
    stopWaiting();
  };
}
