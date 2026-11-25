import { essentials } from './families/essentials';
import { advancedForms } from './families/advanced-forms';
import { rich } from './families/rich';
import {
  AppWindow,
  BadgeCheck,
  BookOpen,
  CheckSquare,
  CircleUserRound,
  Columns3,
  FileInput,
  FolderOpen,
  FormInput,
  Funnel,
  GalleryVerticalEnd,
  GripHorizontal,
  LayoutGrid,
  ListCollapse,
  ListFilter,
  ListMinus,
  MessageSquare,
  MousePointer2,
  PanelTop,
  RectangleEllipsis,
  SlidersHorizontal,
  Table2,
  TextCursorInput,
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
    icon: MousePointer2,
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
    icon: Columns3,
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
    icon: GripHorizontal,
    description: 'Communicate how much work is complete.',
  },
  {
    id: 'dropdown',
    name: 'Dropdown',
    category: 'Actions',
    icon: ListFilter,
    description: 'Keep related actions within reach.',
  },
  {
    id: 'select',
    name: 'Select',
    category: 'Forms',
    icon: ListCollapse,
    description: 'Choose one item from a list of options.',
  },
  {
    id: 'card',
    name: 'Card',
    category: 'Layout',
    icon: PanelTop,
    description: 'Group related content on a shared surface.',
  },
  {
    id: 'accordion',
    name: 'Accordion',
    category: 'Layout',
    icon: GalleryVerticalEnd,
    description: 'Disclose related sections on demand.',
  },
  {
    id: 'field',
    name: 'Field',
    category: 'Forms',
    icon: FormInput,
    description: 'Keep a label, control and hint together.',
  },
  {
    id: 'textarea',
    name: 'Textarea',
    category: 'Forms',
    icon: RectangleEllipsis,
    description: 'Compose and edit longer passages.',
  },
  {
    id: 'toast',
    name: 'Toast',
    category: 'Feedback',
    icon: MessageSquare,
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
    icon: ListMinus,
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

export const entries = [...originalEntries, ...advancedForms, ...rich, ...essentials] as const;
export type OriginalId = (typeof originalEntries)[number]['id'];
export type Entry = (typeof entries)[number];
export type EntryId = Entry['id'];
export const isPattern = (entry: Entry) => 'pattern' in entry;
export const guides = [
  { id: 'overview', name: 'Overview', icon: LayoutGrid },
  { id: 'installation', name: 'Installation', icon: BookOpen },
  { id: 'tokens', name: 'Design tokens', icon: SlidersHorizontal },
  { id: 'patterns', name: 'Admin patterns', icon: FolderOpen },
] as const;
