import type { ComponentPropsWithRef, JSX, ReactElement, Ref, RefCallback } from 'react';

type Tag = keyof JSX.IntrinsicElements;

/** Attributes, classes, styles, handlers or a ref for one element that a component makes. */
export type PartProps<Element extends Tag> = Omit<ComponentPropsWithRef<Element>, 'children'> & {
  [attribute: `data-${string}`]: string | number | boolean | undefined;
};

/**
 * What an application adds to the elements that a component makes, by the name of the part. The
 * names are those of `data-part` in HTML. A part that repeats, such as a tab, gets it every time.
 * `root` is the element around everything. Its class and style are those of the component.
 * `Signs` are the parts that hold an icon or a sign. Their `children` replace it. The label stays
 * the name of the part, so they are a drawing and not words.
 */
export type Parts<Elements extends Record<string, Tag>, Signs extends keyof Elements = never> = {
  readonly [Name in keyof Elements]?: Name extends 'root'
    ? Omit<PartProps<Elements[Name]>, 'className' | 'style' | 'ref'>
    : | (PartProps<Elements[Name]> &
          (Name extends Signs ? { children?: ReactElement | undefined } : unknown))
      | undefined;
};

/** Gives an element to a ref, and returns how to take it back. */
function fill(ref: Ref<unknown> & object, element: unknown) {
  const give = (next: unknown) => (typeof ref === 'function' ? ref(next) : (ref.current = next));
  const undo = give(element);
  // Only a function is a way back. A short arrow function returns what it assigns.
  return typeof undo === 'function' ? (undo as () => void) : () => void give(null);
}

const pairs = new WeakMap<object, WeakMap<object, RefCallback<unknown>>>();
/** One ref for two. The same two always give the same one, so React leaves the element in place. */
function bothRefs(first: Ref<unknown> & object, second: Ref<unknown> & object) {
  const known = pairs.get(first) ?? new WeakMap<object, RefCallback<unknown>>();
  pairs.set(first, known);
  const both: RefCallback<unknown> =
    known.get(second) ??
    ((element) => {
      const undo = [fill(first, element), fill(second, element)];
      return () => undo.forEach((take) => take());
    });
  known.set(second, both);
  return both;
}

/**
 * What a part is given, together with what is set on the same element: both handlers run, the one of
 * the part first, both refs are filled, and classes and styles add up. Any other attribute can have
 * one value only, and there `own` counts.
 */
export function join<Own extends object>(part: object | undefined, own: Own | undefined): Own {
  const joined: Record<string, unknown> = { ...part, ...own };
  for (const [name, given] of Object.entries(part ?? {})) {
    const set = (own as Record<string, unknown> | undefined)?.[name];
    if (given == null) continue;
    if (set == null) joined[name] = given;
    else if (name === 'ref')
      joined.ref = bothRefs(given as RefCallback<unknown>, set as RefCallback<unknown>);
    else if (name === 'className') joined.className = given + ' ' + set;
    else if (name === 'style') joined.style = { ...given, ...set };
    else if (/^on[A-Z]/.test(name) && typeof given === 'function' && typeof set === 'function')
      joined[name] = (...all: unknown[]) => {
        given(...all);
        set(...all);
      };
  }
  return joined as Own;
}
