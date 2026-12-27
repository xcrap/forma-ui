/*
  What a script moves takes its time and its curve from the styles, so a theme can change them and
  less motion sets them to zero. tokens.css says which time and which curve a moment has.
*/

/** One of the times in a computed list such as `transition-duration`, in milliseconds. */
export const timeOf = (list: string, at = 0) => parseFloat(list.split(',').at(at)!) * 1000 || 0;

export const curveOf = (style: CSSStyleDeclaration, name: 'ease' | 'ease-settle' | 'ease-spring') =>
  style.getPropertyValue('--fui-' + name).trim() || 'ease-out';

/** Plays from the first frame on. Without the fill Chrome can show one frame of the end before it. */
export const play = (
  element: Element,
  frames: Keyframe[] | PropertyIndexedKeyframes,
  duration: number,
  easing: string,
  options?: KeyframeAnimationOptions,
) => element.animate(frames, { duration, easing, fill: 'backwards', ...options });

/** Whether nothing may move at all: with less motion, and in a theme that has switched it off. */
export function isStill(element: Element) {
  const win = element.ownerDocument.defaultView!;
  return (
    win.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    parseFloat(win.getComputedStyle(element).getPropertyValue('--fui-motion-duration')) === 0
  );
}
