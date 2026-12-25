type Option = string | number | boolean | undefined;

// In this file, because the types of every entry of the package lead to it.
declare module 'react' {
  interface CSSProperties {
    // Our variables in a style prop: style={{ '--fui-button-radius': '1rem' }}
    [variable: `--fui-${string}`]: string | number | undefined;
  }
  interface HTMLAttributes<T> {
    /** Says the number that a Chart reads, or that of the series with this name or place. */
    'data-chart-value'?: string | number | true | undefined;
    /** Says the name of the point that a Chart reads. */
    'data-chart-label'?: '' | true | undefined;
  }
}

/**
 * Turn typed style options into the data attributes that the stylesheets read.
 * An option that is not set adds nothing, so a data attribute written by hand still applies.
 */
export function styleOptions(options: Record<string, Option>) {
  const attributes: Record<`data-${string}`, string | number> = {};
  for (const [name, value] of Object.entries(options)) {
    if (value === undefined || value === false) continue;
    attributes[`data-${name}`] = value === true ? '' : value;
  }
  return attributes;
}

/** What an option of the same name does for every control. */
export interface ControlLooks {
  /**
   * How large it is, at the same heights as every other control. A number is the attribute of the
   * browser: the characters that an input is wide, or the rows that a select shows.
   */
  size?: 'sm' | 'md' | 'lg' | number | undefined;
  /** The older name of `size`. */
  controlSize?: 'sm' | 'md' | 'lg' | undefined;
  /** What the value means. Leave it out for the neutral look. */
  tone?: 'accent' | 'info' | 'success' | 'warning' | 'danger' | undefined;
}
/** What an option of the same name does for every control that holds text. */
export interface FieldLooks extends ControlLooks {
  /** `ghost` shows only the text until someone comes to edit it. */
  appearance?: 'outline' | 'soft' | 'underline' | 'ghost' | undefined;
  /** As wide as its container, for a control that is only as wide as its value. */
  fullWidth?: boolean | undefined;
}

/** The height that was asked for, under either name. */
export const heightOf = ({ size, controlSize }: ControlLooks) =>
  size === 'sm' || size === 'md' || size === 'lg' ? size : controlSize;

/** The data attributes for these options, and the props that are left. */
export function takeLooks<Props extends FieldLooks>({
  size,
  controlSize,
  tone,
  appearance,
  fullWidth,
  ...rest
}: Props) {
  const height = heightOf({ size, controlSize });
  const looks = { size: height, tone, appearance, 'full-width': fullWidth };
  const native = size === undefined || size === height ? {} : { size: size as number };
  return [styleOptions(looks), { ...rest, ...native }] as const;
}
