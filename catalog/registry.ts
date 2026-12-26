import { essentials } from './families/essentials';
import { advancedForms } from './families/advanced-forms';
import { rich } from './families/rich';
import { workspace } from './families/workspace';
import { inputs } from './families/inputs';
import { insights } from './families/insights';
import { surfaces } from './families/surfaces';
import { admin } from './families/admin';
import {
  AppWindow,
  BadgeCheck,
  BellRing,
  Captions,
  CheckSquare,
  ChevronsUpDown,
  CircleUserRound,
  FileInput,
  Funnel,
  LayoutPanelTop,
  ListCollapse,
  Loader,
  MousePointerClick,
  SeparatorHorizontal,
  SquareChevronDown,
  StickyNote,
  Table2,
  TextCursorInput,
  TextInitial,
  ToggleRight,
} from 'lucide-react';

export const categories = [
  'Actions',
  'Forms',
  'Feedback',
  'Layout',
  'Navigation',
  'Data display',
] as const;
export type Category = (typeof categories)[number];
export type Section = 'components' | 'patterns';

export const originalEntries = [
  {
    id: 'button',
    name: 'Button',
    category: 'Actions',
    icon: MousePointerClick,
    description: 'Trigger an action with a clear hierarchy.',
  },
  {
    id: 'badge',
    name: 'Badge',
    category: 'Feedback',
    icon: BadgeCheck,
    description: 'Show a status or label at a glance.',
  },
  {
    id: 'switch',
    name: 'Switch',
    category: 'Forms',
    icon: ToggleRight,
    description: 'Turn a preference on or off.',
  },
  {
    id: 'input',
    name: 'Input',
    category: 'Forms',
    icon: TextCursorInput,
    description: 'Capture a single line of text.',
  },
  {
    id: 'tabs',
    name: 'Tabs',
    category: 'Navigation',
    icon: LayoutPanelTop,
    description: 'Move between related views in place.',
  },
  {
    id: 'avatar',
    name: 'Avatar',
    category: 'Data display',
    icon: CircleUserRound,
    description: 'Represent a person with an image or initials.',
  },
  {
    id: 'dialog',
    name: 'Dialog',
    category: 'Feedback',
    icon: AppWindow,
    description: 'Focus attention on a task or decision.',
  },
  {
    id: 'checkbox',
    name: 'Checkbox',
    category: 'Forms',
    icon: CheckSquare,
    description: 'Choose any combination of options.',
  },
  {
    id: 'progress',
    name: 'Progress',
    category: 'Feedback',
    icon: Loader,
    description: 'Communicate how much work is complete.',
  },
  {
    id: 'dropdown',
    name: 'Dropdown',
    category: 'Actions',
    icon: SquareChevronDown,
    description: 'Keep related actions within reach.',
  },
  {
    id: 'select',
    name: 'Select',
    category: 'Forms',
    icon: ChevronsUpDown,
    description: 'Choose one item from a list of options.',
  },
  {
    id: 'card',
    name: 'Card',
    category: 'Layout',
    icon: StickyNote,
    description: 'Group related content on a shared surface.',
  },
  {
    id: 'accordion',
    name: 'Accordion',
    category: 'Layout',
    icon: ListCollapse,
    description: 'Disclose related sections on demand.',
  },
  {
    id: 'field',
    name: 'Field',
    category: 'Forms',
    icon: Captions,
    description: 'Keep a label, control and hint together.',
  },
  {
    id: 'textarea',
    name: 'Textarea',
    category: 'Forms',
    icon: TextInitial,
    description: 'Compose and edit longer passages.',
  },
  {
    id: 'toast',
    // The script makes the messages. What people write is the place for them.
    attribute: 'toast-region',
    name: 'Toast',
    category: 'Feedback',
    icon: BellRing,
    description: 'Acknowledge an action with a short message.',
  },
  {
    id: 'table',
    name: 'Table',
    category: 'Data display',
    icon: Table2,
    description: 'Compare records in rows and columns.',
  },
  {
    id: 'separator',
    name: 'Separator',
    category: 'Layout',
    icon: SeparatorHorizontal,
    description: 'Mark a boundary between related sections.',
  },
  {
    id: 'filter-bar',
    name: 'Filter bar',
    category: 'Forms',
    icon: Funnel,
    description: 'Search and filter an editorial listing.',
    pattern: true,
  },
  {
    id: 'file-picker',
    name: 'File picker',
    category: 'Forms',
    icon: FileInput,
    description: 'Select media and review the files before upload.',
    pattern: true,
  },
] as const;

export const entries = [
  ...originalEntries,
  ...advancedForms,
  ...rich,
  ...essentials,
  ...workspace,
  ...inputs,
  ...insights,
  ...surfaces,
  ...admin,
] as const;
export type OriginalId = (typeof originalEntries)[number]['id'];
export type Entry = (typeof entries)[number];
export type EntryId = Entry['id'];
export const isPattern = (entry: Entry) => 'pattern' in entry;
/** The attribute that makes the component in HTML. */
export const attributeOf = (entry: Entry) =>
  `data-fui="${'attribute' in entry ? entry.attribute : entry.id}"`;
export const guides = [
  {
    id: 'overview',
    name: 'Overview',
    description: 'What the library is, and what it gives you.',
  },
  {
    id: 'components',
    name: 'Components',
    description: 'Every component at a glance, in groups by what it is for.',
  },
  {
    id: 'guides',
    name: 'All guides',
    description: 'One page for each subject, from the first line to your own server.',
  },
  {
    id: 'installation',
    name: 'Installation',
    description: 'Add the stylesheet to a page, or the package to a React app.',
  },
  {
    id: 'theming',
    name: 'Theming',
    description: 'Choose a look, use your color, and set dark mode and density.',
  },
  {
    id: 'control',
    name: 'Styling components',
    description: 'Tone, appearance, sizes and the style variables of each component.',
  },
  {
    id: 'stack',
    name: 'Stack and cluster',
    description: 'Put components one under the other or side by side, with even space.',
  },
  {
    id: 'validation',
    name: 'Forms and validation',
    description: 'Rules, messages in your words, and answers from a server.',
  },
  {
    id: 'server-html',
    name: 'Server-rendered HTML',
    description: 'Markup from any server, and markup that arrives later.',
  },
  {
    id: 'uploads',
    name: 'Uploads',
    description: 'Files in parts that go on after a lost connection, with two small servers.',
  },
  {
    id: 'accessibility',
    name: 'Accessibility',
    description: 'What the components do, what you write, and how it is checked.',
  },
  {
    id: 'themes',
    name: 'Themes',
    description: 'Pick a complete look, change it, check its contrast and take the CSS.',
  },
  {
    id: 'tokens',
    name: 'Design tokens',
    description: 'The variables behind color, type, shape and motion, ready to copy.',
  },
  {
    id: 'patterns',
    name: 'Patterns',
    description: 'Tables, forms, settings and lists, put together from components.',
  },
  {
    id: 'showcase',
    name: 'Showcase',
    description: 'Four finished pages made with one library.',
  },
  {
    id: 'changelog',
    name: 'Changelog',
    description: 'What is new in each version, and what to do when you update.',
  },
] as const;

/** The menu at the top, by name and page. index.html has the same links for the first paint. */
export const menu = [
  ['Components', 'components'],
  ['Install', 'installation'],
  ['Guides', 'guides'],
  ['Themes', 'themes'],
  ['Showcase', 'showcase'],
] as const;

/** The page in the menu that another page belongs to. An unknown address belongs to none. */
export function menuOf(route: string): string | undefined {
  if (route === 'overview') return;
  if (menu.some(([, id]) => id === route)) return route;
  const entry = entries.find(({ id }) => id === route);
  // The patterns stand among the guides, as they do in the list at the side.
  if (entry) return isPattern(entry) ? 'guides' : 'components';
  return guides.some(({ id }) => id === route) ? 'guides' : undefined;
}
