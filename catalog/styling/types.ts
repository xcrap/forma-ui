/** A CSS variable people can set on a component, and what the docs need to offer a control for it. */
export type Knob = {
  name: `--fui-${string}`;
  /** Two words if you can, such as "Corner radius". The page already says which component it is. */
  label: string;
  /** What it changes, in a few words. */
  detail: string;
  kind: 'color' | 'length' | 'number' | 'shadow' | 'time';
  /** The value when nobody sets it, as the stylesheet has it, such as "var(--fui-radius)". */
  initial: string;
  /**
   * A value that looks clearly different from the default. The checks set this one. A length in px
   * here is copied in px, for lines of one or two pixels. Every other length is copied in rem.
   */
  sample: string;
  /** The range of the slider, in px for lengths and ms for times. */
  min?: number;
  max?: number;
  step?: number;
  /** The part that shows the change, when it is not the component itself: a name or a selector. */
  part?: string;
  /** Attributes the component needs before the variable has an effect, such as { 'data-dot': '' }. */
  when?: Record<string, string>;
};

/** Knobs by component id. */
export type Styling = Record<string, readonly Knob[]>;
