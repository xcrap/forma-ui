/** Internal labels for the built in components. The public translation API stays in src/words.d.ts. */
export function word(
  element: Element,
  name: string | readonly string[],
  values?: Record<string, string | number | undefined>,
): string;
