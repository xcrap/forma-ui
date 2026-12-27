import { curveOf, play, timeOf } from '../motion.js';

/** Hundreds of tags just close up, and a list that is pasted is there at once. */
const LONGEST = 100;
const MOST = 8;

/** The tags of a field close the gap of one that goes. `strip` gives them in their order. */
export function createTagTrip(strip: () => HTMLElement[]) {
  let slides: Animation[] = [];
  // The line that a tag is in, wherever the page or the field has scrolled, and its place in it.
  const at = (tag: HTMLElement) => ({
    line: tag.offsetTop,
    x: tag.getBoundingClientRect().left,
  });
  function end() {
    for (const slide of slides.splice(0)) slide.cancel();
  }
  return {
    /** What a key asks for is there at once, also in the middle of something. */
    end,
    /** Call this before a tag goes. What it returns lets the others follow, once it has gone. */
    note() {
      const all = strip();
      if (!all.length || all.length > LONGEST) return end;
      const style = all[0].ownerDocument.defaultView!.getComputedStyle(all[0]);
      const time = timeOf(style.transitionDuration);
      const easing = curveOf(style, 'ease-settle');
      const places = new Map(
        all.map((tag) => [
          tag,
          { ...at(tag), opacity: tag.ownerDocument.defaultView!.getComputedStyle(tag).opacity },
        ]),
      );
      return () => {
        end();
        if (!time) return;
        let way = 0;
        for (const [tag, to] of strip().map((tag) => [tag, at(tag)] as const)) {
          const from = places.get(tag);
          if (!from) continue;
          // One that comes up from the next line would cross the others. It fades in with its line.
          const jumps = from.line !== to.line;
          if (!jumps) way = from.x - to.x;
          if (!jumps && Math.abs(way) < 0.5) continue;
          const start = { translate: way + 'px', opacity: jumps ? '0' : from.opacity };
          slides.push(play(tag, [start, {}], time, easing));
        }
      };
    },
    /** New tags: the word is there, and its ground grows out from behind it. */
    arrive(tags: HTMLElement[]) {
      if (tags.length > MOST) return;
      for (const tag of tags) {
        tag.setAttribute('data-new', '');
        const all = tag.getAnimations({ subtree: true }).map(({ finished }) => finished);
        void Promise.allSettled(all).then(() => tag.removeAttribute('data-new'));
      }
    },
  };
}
