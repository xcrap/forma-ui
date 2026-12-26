/*
  Several short values in one text, with commas between them: "harbor, lighthouse". That is what a
  field for tags holds, with and without its script. A value that has a comma itself stands in quotes,
  as in a CSV file.
*/

// Commas and semicolons, also the ones of Arabic, Chinese and Japanese, and what a list has that comes
// from a sheet or a document.
const signs = ',;\\n\\r\\t،؛，；、';
/** @internal */
export const separator = new RegExp(`[${signs}]`);
const entry = new RegExp(
  `\\s*(?:"((?:[^"]|"")*)"\\s*(?=[${signs}]|$)|([^${signs}]*))(?:[${signs}]|$)`,
  'g',
);

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The values in a text, in their order. */
export const splitTags = (text: string) =>
  Array.from(text.matchAll(entry), ([, quoted, plain]) =>
    tidy(quoted?.replaceAll('""', '"') ?? plain),
  ).filter(Boolean);

/** The text for some values. */
export const joinTags = (values: readonly string[]) =>
  values
    .map((value) =>
      separator.test(value) || value.startsWith('"') ? `"${value.replaceAll('"', '""')}"` : value,
    )
    .join(', ');
