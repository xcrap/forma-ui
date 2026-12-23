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
