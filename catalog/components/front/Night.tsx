import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { Switch } from '@forma-ui/react';
import { saveAppearance } from '@forma-ui/core/theme';
import { useAppearance } from '../ThemeControls';

/** The switch of the library, a third of the window wide. It turns the whole site to night. */
export function Night() {
  const { dark } = useAppearance();
  const knob = useRef<HTMLInputElement>(null);

  function turn(next: boolean) {
    const change = () => flushSync(() => saveAppearance(next ? 'dark' : 'light'));
    const root = document.documentElement;
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return change();
    const { x, y, width, height } = knob.current!.getBoundingClientRect();
    const [left, top] = [x + width / 2, y + height / 2];
    const reach = Math.hypot(Math.max(left, innerWidth - left), Math.max(top, innerHeight - top));
    root.dataset.turning = '';
    const transition = document.startViewTransition(change);
    transition.ready
      .then(() =>
        root.animate(
          {
            clipPath: [
              `circle(0 at ${left}px ${top}px)`,
              `circle(${reach}px at ${left}px ${top}px)`,
            ],
          },
          {
            duration: 700,
            easing: 'cubic-bezier(0.3, 0.7, 0.1, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      // A window that is resized meanwhile cuts it short. The night is there all the same.
      .catch(() => {});
    void transition.finished.finally(() => delete root.dataset.turning);
  }

  return (
    <section className="front-night" aria-labelledby="front-night">
      <div>
        <Switch
          ref={knob}
          aria-label="Dark"
          checked={dark}
          onChange={(event) => turn(event.target.checked)}
        />
      </div>
      <header>
        <h2 id="front-night">{dark ? 'Turn on the light.' : 'Turn off the light.'}</h2>
        <p>Every component is drawn twice, once for the day and once for the night.</p>
      </header>
    </section>
  );
}
