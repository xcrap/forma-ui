import type { EntryId } from './registry';

type Recipe = {
  /** The name of its file in catalog/patterns. */
  id: string;
  name: string;
  text: string;
  /** What it is made of, the main parts first. */
  uses: readonly EntryId[];
  /** As wide as it would be in a page. */
  width?: string;
};

/** Finished pieces of a page. Each one is a file of its own: what runs is the source below it. */
export const recipes = [
  {
    id: 'story-table',
    name: 'Table with bulk actions',
    text: 'Search, filter, sort, turn pages, and act on the rows that are checked. Every action can be undone.',
    uses: ['table', 'filter-bar', 'pagination', 'toast'],
  },
  {
    id: 'settings-page',
    name: 'Settings page',
    text: 'Change anything and a bar comes up with Save and Discard. It leaves when nothing is left to save.',
    uses: ['action-bar', 'switch', 'field', 'card'],
    width: '36rem',
  },
  {
    id: 'sign-in',
    name: 'Sign-in with errors',
    text: 'Send it empty, with half an address, and with the wrong password. Each time it says what to do next.',
    uses: ['field', 'password-input', 'callout'],
    width: '25rem',
  },
  {
    id: 'command-list',
    name: 'List with commands',
    text: 'Every task can be finished or given to somebody from the keyboard. Open the commands and type a part of its name.',
    uses: ['command', 'item', 'avatar'],
    width: '36rem',
  },
  {
    id: 'team-access',
    name: 'Team with roles',
    text: 'A role changes in its row. Removing somebody asks first, and says what happens to their work.',
    uses: ['item', 'select', 'alert-dialog'],
    width: '36rem',
  },
  {
    id: 'photo-form',
    name: 'Form with files',
    text: 'The files go with the rest of the form. Nothing is uploaded before it is sent.',
    uses: ['file-picker', 'field', 'textarea'],
    width: '30rem',
  },
] as const satisfies readonly Recipe[];

export type RecipeId = (typeof recipes)[number]['id'];
