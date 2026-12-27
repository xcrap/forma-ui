/**
 * What never ends in a page and moves all the time, or turns faster than once in a second and a half.
 * With reduced motion there is none: a wait shows as a slow fade or a slow turn. This runs inside the
 * page, and looks into the frames of the examples too.
 */
export function restless() {
  const quiet = ['offset', 'computedOffset', 'easing', 'composite', 'opacity', 'rotate'];
  const frames = Array.from(document.querySelectorAll('iframe'), (frame) => frame.contentDocument);
  return [document, ...frames]
    .flatMap((view) => view?.getAnimations() ?? [])
    .filter(({ effect }) => {
      const { iterations, duration } = effect.getComputedTiming();
      if (iterations !== Infinity) return false;
      const used = effect.getKeyframes().flatMap(Object.keys);
      return (
        used.some((name) => !quiet.includes(name)) || (used.includes('rotate') && duration < 1500)
      );
    })
    .map(({ animationName, effect: { target, pseudoElement } }) => {
      const name = target.dataset.fui ?? target.dataset.part ?? target.localName;
      return `${animationName} on ${name}${pseudoElement ?? ''}`;
    });
}
