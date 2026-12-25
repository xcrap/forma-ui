import { version } from '../../package.json';

/** 0.1 of 0.1.0. A fix changes nothing that a reader has to know. */
export const shortVersion = version.split('.').slice(0, 2).join('.');
/** The ready-made files of this version, for a page without an install. */
export const ready = `https://cdn.jsdelivr.net/npm/formafui@${version}/forma`;
/** What a stylesheet with Tailwind starts with. */
export const twoLines = `@import 'tailwindcss';
@import 'formafui';`;
