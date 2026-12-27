import { mediaTime } from '../media-time.js';

/** The last seconds get the whole ring once more. */
export const LAST = 10;

/** In seconds. A time can also be written as "10:00" or "1:30:00", and "-0:30" takes some away. */
export const secondsOf = (text = '') =>
  text
    .replace('-', '')
    .split(':')
    .reduce((sum, part) => sum * 60 + (Number(part) || 0), 0) * (/^\s*-/.test(text) ? -1 : 1);

/** 60 lines from the rim inward, in a box of 100 by 100 with its middle at 0. How long is up to CSS. */
export const timerMarks = Array.from({ length: 60 }, (_, i) => {
  const turn = (i * Math.PI) / 30;
  const at = (far: number) =>
    (Math.sin(turn) * far).toFixed(2) + ' ' + (Math.cos(turn) * -far).toFixed(2);
  return `M${at(50)}L${at(25)}`;
}).join('');

/** Of several digits. One that stands alone is in the middle by itself. */
export const startsWithOne = (text: string) => /^1./.test(text);

export interface TimerLook {
  /** All of it, and what is left, in seconds. */
  total: number;
  left: number;
  isRunning: boolean;
  count?: string | undefined;
  face?: string | undefined;
  layout?: string | undefined;
}

/** What a timer shows at one moment. React asks for it as well, to write the first one. */
export function timerFace({ isRunning, count, face, layout, ...look }: TimerLook) {
  // An app that takes one time from another has parts of a second, or more than there is.
  const total = Math.max(0, Math.round(look.total) || 0);
  const left = Math.min(total, Math.max(0, Math.ceil(look.left) || 0));
  const isUp = count === 'up';
  const isInline = layout === 'inline';
  const isLast = !isUp && !isInline && isRunning && left > 0 && left <= LAST && total > LAST;
  const share = isLast ? left / LAST : total ? left / total : 0;
  const exact = (isUp ? 1 - share : share) * 60;
  const value = isUp ? total - left : left;
  return {
    value,
    text: isLast ? String(value) : mediaTime(value),
    /** How many marks are left. One is there or not, and a line ends wherever it is. */
    edge: isInline || face === 'line' ? Number(exact.toFixed(2)) : Math.ceil(exact - 0.001),
    isLast,
    isLong: total >= 3600,
  };
}
