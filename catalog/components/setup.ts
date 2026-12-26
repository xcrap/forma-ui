import { version } from '../../package.json';

export { version };
/** The ready-made files of this version, for a page without an install. */
export const ready = `https://cdn.jsdelivr.net/npm/formafui@${version}/forma`;
/** What a stylesheet with Tailwind starts with. */
export const twoLines = `@import 'tailwindcss';
@import 'formafui';`;
