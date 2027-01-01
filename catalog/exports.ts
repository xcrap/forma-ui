import type { EntryId, guides } from './registry';

/** What the React package calls a component. Every other family exports one, named after its id. */
const exportNames: Partial<Record<EntryId, readonly string[]>> = {
  avatar: ['Avatar', 'AvatarGroup'],
  button: ['Button', 'ButtonLink'],
  card: ['Card', 'CardHeader', 'CardTitle', 'CardBody', 'CardFooter'],
  'card-stack': ['CardStack', 'CardStackItem', 'CardPile', 'CardPileItem'],
  checkbox: ['Checkbox', 'CheckboxGroup', 'CheckboxOption'],
  command: ['CommandPalette'],
  context: ['ContextMenu'],
  'description-list': ['DescriptionList', 'DescriptionItem'],
  dialog: ['Dialog', 'DialogBody', 'DialogFooter', 'DialogClose'],
  field: ['FormField', 'Field'],
  'filter-bar': ['FilterBar', 'MoreFilters'],
  gallery: ['Gallery', 'GalleryItem', 'GalleryViewer'],
  input: ['Input', 'InputGroup', 'InputAddon'],
  item: ['Item', 'ItemList'],
  kbd: ['Kbd', 'KbdList', 'KbdItem'],
  'live-activity': ['LiveActivity', 'LiveActivityItem'],
  radio: ['RadioGroup', 'Radio'],
  rating: ['Rating', 'RatingValue'],
  'rolling-number': ['RollingNumber', 'RollingText'],
  select: ['Select', 'SelectMenu'],
  sidebar: ['Sidebar', 'SidebarTrigger'],
  stat: ['Stat', 'StatGroup'],
  'swipe-list': ['SwipeList', 'SwipeListItem', 'SwipeAction'],
  switch: ['Switch', 'SettingsGroup', 'SettingsRow', 'SettingsOptions'],
  table: ['Table', 'TableScroll', 'TableFrame'],
  tabs: ['Tabs', 'TabLinks'],
  timeline: ['Timeline', 'TimelineItem'],
  toast: ['ToastTrigger', 'ToastRegion'],
  wheel: ['Wheel', 'WheelColumn'],
  'work-steps': ['WorkSteps', 'SourceMark'],
};
export const exportsFor = (id: EntryId): readonly string[] =>
  exportNames[id] ?? [id.replace(/(^|-)(\w)/g, (_, __, letter) => letter.toUpperCase())];

/** The other exports of the package, by the page that explains them. The search finds them there. */
const others: Partial<Record<EntryId | (typeof guides)[number]['id'], readonly string[]>> = {
  avatar: ['avatarToneOf', 'initialsOf'],
  card: ['CardLink', 'Description'],
  control: ['Words', 'useWords'],
  gallery: ['GalleryCount'],
  icon: ['iconNames'],
  stack: ['Stack', 'Cluster'],
  table: [
    'TableRow',
    'TableSortHeader',
    'TableExpand',
    'TableDetail',
    'TableEmpty',
    'TableCount',
    'ColumnManager',
    'useList',
    'useColumns',
  ],
  theming: ['Theme', 'useAppearance'],
  timeline: ['TimelineGroup'],
};
export const allExportsFor = (id: string): readonly string[] => [
  ...(exportNames[id as EntryId] ?? []),
  ...(others[id as EntryId] ?? []),
];
