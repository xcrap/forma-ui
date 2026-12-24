type Option = string | number | boolean | undefined;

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
  /** `size` is taken by the native attributes, so the control height has its own name. */
  controlSize?: 'sm' | 'md' | 'lg';
  /** What the value means. Leave it out for the neutral look. */
  tone?: 'accent' | 'info' | 'success' | 'warning' | 'danger';
}
/** What an option of the same name does for every control that holds text. */
export interface FieldLooks extends ControlLooks {
  /** `ghost` shows only the text until someone comes to edit it. */
  appearance?: 'outline' | 'soft' | 'underline' | 'ghost';
  /** As wide as its container, for a control that is only as wide as its value. */
  fullWidth?: boolean;
}

/** The data attributes for these options, and the props that are left. */
export function takeLooks<Props extends FieldLooks>({
  controlSize,
  tone,
  appearance,
  fullWidth,
  ...rest
}: Props) {
  const looks = { size: controlSize, tone, appearance, 'full-width': fullWidth };
  return [styleOptions(looks), rest] as const;
}
