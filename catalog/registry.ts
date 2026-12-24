import { essentials } from './families/essentials';
import { advancedForms } from './families/advanced-forms';
import { rich } from './families/rich';
import { workspace } from './families/workspace';
import { inputs } from './families/inputs';
import { insights } from './families/insights';
import { surfaces } from './families/surfaces';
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
] as const;
export type OriginalId = (typeof originalEntries)[number]['id'];
export type Entry = (typeof entries)[number];
export type EntryId = Entry['id'];
export const isPattern = (entry: Entry) => 'pattern' in entry;
export const guides = [
  {
    id: 'overview',
    name: 'Overview',
    description: 'What the library is, and all 72 components at their own size.',
  },
  {
    id: 'installation',
    name: 'Installation',
    description: 'Add the stylesheet to a page, or the package to a React app.',
  },
  {
    id: 'tokens',
    name: 'Design tokens',
    description: 'The variables behind color, type, shape and motion, ready to copy.',
  },
  {
    id: 'patterns',
    name: 'Patterns',
    description: 'Filters, uploads and forms, put together from components.',
  },
  {
    id: 'showcase',
    name: 'Showcase',
    description: 'Four finished pages made with one library.',
  },
] as const;
