import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { Switch, useAppearance } from 'formafui/react';

/** The switch of the library, a third of the window wide. It turns the whole site to night. */
export function Night() {
  const { dark, setAppearance } = useAppearance();
  const knob = useRef<HTMLInputElement>(null);

  function turn(next: boolean) {
    const change = () => flushSync(() => setAppearance(next ? 'dark' : 'light'));
    const root = document.documentElement;
    const node = knob.current!;
    const duration = parseFloat(
      getComputedStyle(node, '::before').transitionDuration.split(',')[0],
    );
    // At once after a key, with less motion and in a theme without any.
    if (!document.startViewTransition || node.matches(':focus-visible') || !duration)
      return change();
    const { x, y, width, height } = node.getBoundingClientRect();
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
            duration: duration * 1400,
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
