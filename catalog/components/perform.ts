import type { EntryId } from '../registry';

/*
  Each component in the gallery can show what it does, once, when it is pointed at. It uses the
  component's own behavior, then puts everything back.
*/
type Undo = () => void;
type Act = (stage: HTMLElement) => Undo | void;

/** Presses the first match, then the element that was current before. */
const press =
  (selector: string, back?: string): Act =>
  (stage) => {
    const before = back ? stage.querySelector<HTMLElement>(back) : null;
    const target = stage.querySelector<HTMLElement>(selector);
    target?.click();
    return () => {
      // A calendar draws its days anew, so the one to go back to is a new element.
      if (back && !before?.isConnected) stage.querySelector<HTMLElement>(back)?.click();
      else (before ?? target)?.click();
    };
  };

/** Plays a surface the way it opens on a page. */
const arrive =
  (selector: string, from: string, origin = 'top'): Act =>
  (stage) => {
    const surface = stage.querySelector<HTMLElement>(selector);
    if (!surface) return;
    surface.style.transformOrigin = origin;
    surface.animate([{ opacity: 0, transform: from }, {}], {
      duration: 260,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
  };

/** Draws a figure from its first value to its last. */
const draw =
  (selector: string): Act =>
  (stage) => {
    stage
      .querySelector(selector)
      ?.animate([{ clipPath: 'inset(-4px 100% -4px -4px)' }, { clipPath: 'inset(-4px)' }], {
        duration: 700,
        easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
      });
  };

/** Moves a range out and back, the way a hand would. */
const slide =
  (selector: string, to: number): Act =>
  (stage) => {
    const input = stage.querySelector<HTMLInputElement>(selector);
    if (!input) return;
    const from = input.valueAsNumber;
    glide(from, to, 420, (value) => set(input, value));
    return () => glide(to, from, 420, (value) => set(input, value));
  };

function set(input: HTMLInputElement, value: number | string) {
  // React watches the property, so the change goes through the element's own setter.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
    input,
    String(value),
  );
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
function glide(from: number, to: number, duration: number, step: (value: number) => void) {
  const start = performance.now();
  requestAnimationFrame(function frame(now) {
    const part = Math.min(1, Math.max(0, (now - start) / duration));
    step(from + (to - from) * (1 - (1 - part) ** 3));
    if (part < 1) requestAnimationFrame(frame);
  });
}

const acts: Partial<Record<EntryId, Act>> = {
  accordion: (stage) => {
    const [first, second] = stage.querySelectorAll<HTMLElement>('summary');
    second?.click();
    return () => {
      if (second?.closest('details')?.open) second.click();
      if (!first?.closest('details')?.open) first?.click();
    };
  },
  'alert-dialog': arrive('[data-ui="card"]', 'scale(0.96)', 'center'),
  calendar: press('[data-date="2026-11-26"]', '[data-date="2026-11-25"]'),
  carousel: (stage) => {
    stage.querySelector<HTMLElement>('[data-step="next"]')?.click();
    return () => stage.querySelector<HTMLElement>('[data-step="previous"]')?.click();
  },
  chart: draw('[data-part="plot"] svg'),
  checkbox: press('input:not(:checked)'),
  command: arrive('[data-part="palette"]', 'scale(0.97)'),
  compare: slide('input[type="range"]', 78),
  context: arrive('[data-part="surface"]', 'scale(0.96)', 'top left'),
  dialog: arrive('[data-ui="card"]', 'scale(0.96)', 'center'),
  dropdown: arrive('[data-part="panel"]', 'scale(0.96)', 'top left'),
  heatmap: draw('tbody'),
  'hover-card': arrive('[data-part="surface"]', 'translateY(4px) scale(0.98)', 'bottom'),
  kanban: (stage) => {
    stage.querySelector<HTMLElement>('[data-card="boats"] [data-move="next"]')?.click();
    return () =>
      stage.querySelector<HTMLElement>('[data-card="boats"] [data-move="previous"]')?.click();
  },
  'number-input': (stage) => {
    const [less, more] = stage.querySelectorAll('button');
    more?.click();
    return () => less?.click();
  },
  'otp-input': (stage) => {
    const input = stage.querySelector<HTMLInputElement>('input');
    if (!input || stage.querySelectorAll('input').length > 1) return;
    set(input, '4829');
    const next = setTimeout(() => set(input, '48291'), 240);
    return () => {
      clearTimeout(next);
      set(input, '482');
    };
  },
  'password-input': press('button'),
  pillbox: press('input[type="checkbox"]:not(:checked)'),
  popover: arrive('[data-part="surface"]', 'translateY(-4px) scale(0.97)'),
  progress: (stage) => {
    const bar = stage.querySelector('progress');
    if (!bar) return;
    const { value } = bar;
    glide(0, value, 800, (now) => (bar.value = now));
  },
  radio: press('input:not(:checked)', 'input:checked'),
  rating: press('input[value="5"]', 'input:checked'),
  segmented: press('input:checked ~ input, label:has(:checked) + label input', 'input:checked'),
  slider: slide('input[type="range"]', 92),
  stat: draw('[data-part="trend"] svg'),
  switch: press('input:not(:checked)'),
  tabs: press('[role="tab"][aria-selected="false"]', '[role="tab"][aria-selected="true"]'),
  toast: arrive('[data-ui="toast"]', 'translateY(100%)'),
  toggle: press('[aria-pressed="false"]'),
  tooltip: arrive('[role="tooltip"]', 'translateY(4px) scale(0.97)', 'bottom'),
  tree: (stage) => {
    const chevron = stage.querySelector<HTMLElement>('[data-expanded] [data-part="chevron"]');
    chevron?.click();
    return () => chevron?.click();
  },
};

const playing = new WeakSet<Element>();
export function perform(id: EntryId, specimen: HTMLElement) {
  const act = acts[id];
  const stage = specimen.querySelector<HTMLElement>('.specimen-stage');
  if (!act || !stage?.firstElementChild || playing.has(specimen)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  playing.add(specimen);
  const undo = act(stage);
  setTimeout(() => {
    undo?.();
    setTimeout(() => playing.delete(specimen), 500);
  }, 1100);
}
