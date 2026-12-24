import type { EntryId } from './registry';

/** What the React package calls a component. Every other family exports one, named after its id. */
const exportNames: Partial<Record<EntryId, readonly string[]>> = {
  avatar: ['Avatar', 'AvatarGroup'],
  button: ['Button', 'ButtonLink'],
  card: ['Card', 'CardHeader', 'CardTitle', 'CardBody', 'CardFooter'],
  checkbox: ['Checkbox', 'CheckboxGroup', 'CheckboxOption'],
  command: ['CommandPalette'],
  context: ['ContextMenu'],
  'description-list': ['DescriptionList', 'DescriptionItem'],
  dialog: ['Dialog', 'DialogBody', 'DialogFooter', 'DialogClose'],
  field: ['FormField', 'Field'],
  'filter-bar': ['FilterBar', 'MoreFilters'],
  input: ['Input', 'InputGroup', 'InputAddon'],
  item: ['Item', 'ItemList'],
  kbd: ['Kbd', 'KbdList', 'KbdItem'],
  radio: ['RadioGroup', 'Radio'],
  rating: ['Rating', 'RatingValue'],
  select: ['Select', 'SelectMenu'],
  sidebar: ['Sidebar', 'SidebarTrigger'],
  stat: ['Stat', 'StatGroup'],
  switch: ['Switch', 'SettingsGroup', 'SettingsRow', 'SettingsOptions'],
  table: ['Table', 'TableScroll', 'TableFrame'],
  tabs: ['Tabs', 'TabLinks'],
  timeline: ['Timeline', 'TimelineItem'],
  toast: ['ToastTrigger', 'ToastRegion'],
};
export const exportsFor = (id: EntryId): readonly string[] =>
  exportNames[id] ?? [id.replace(/(^|-)(\w)/g, (_, __, letter) => letter.toUpperCase())];
