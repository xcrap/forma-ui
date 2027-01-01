import { looks } from 'formafui/theme';
import type { GuideWithSections } from './guide-sections';
import type { RecipeId } from './recipes';
import type { EntryId, guides } from './registry';

type Page = EntryId | (typeof guides)[number]['id'];
/**
 * Other names people search for, the most likely first. A page's own name, category and
 * description already match, and so do the names of its React exports.
 */
export const searchWords: Partial<
  Record<Page | `${GuideWithSections}?section=${string}` | `patterns?section=${RecipeId}`, string>
> = {
  accessibility: 'a11y aria contrast keyboard screen reader wcag rtl right to left direction',
  'action-bar': 'bulk actions save bar selection toolbar unsaved changes',
  accordion: 'collapse collapsible disclosure expander faq',
  'alert-dialog': 'confirm confirmation modal delete discard',
  autocomplete: 'combobox typeahead suggestions',
  avatar: 'initials picture user',
  badge: 'chip label pill status tag',
  banner: 'announcement notice',
  breadcrumbs: 'path trail',
  button: 'cta link submit copy clipboard loading spinner',
  'button-group': 'split button toolbar',
  calendar: 'date month iso format',
  callout: 'alert message note notice',
  card: 'panel tile box container',
  'card-stack': 'wallet pass deck notifications notices pile tickets loyalty payment',
  carousel: 'gallery slider slideshow',
  chart: 'bar donut doughnut graph line pie plot ring',
  checkbox: 'tick multiple choice',
  command: 'search cmdk launcher spotlight',
  compare: 'before after slider',
  components: 'all gallery index list overview',
  composer: 'chat message prompt',
  context: 'right click menu',
  control: 'css custom properties density override size styling tone variables classname',
  'control?section=words': 'i18n translation translate language locale localization l10n lang',
  'contents-rail':
    'table of contents toc on this page scrollspy scroll spy outline headings anchor progress reading article jump',
  'date-picker':
    'daterange range period day month year first iso format data-format natural language yesterday',
  'datetime-picker': '24 hours clock am pm iso format data-format',
  'description-list': 'details key value properties',
  dial: 'gauge speedometer speed tachometer needle knob live value monitor',
  dialog: 'drawer modal overlay sheet popup lightbox bottomsheet',
  dropdown: 'menu actions',
  editor:
    'align alignment center justify markdown paragraph styles rich text wysiwyg own custom formats marks',
  'empty-state': 'blank zero no results',
  field: 'label error form hint validation formfield',
  'file-picker': 'attachment upload',
  'file-upload':
    'attachment dropzone sortable reorder photos resumable chunked chunks progress pause resume resize compress image webp',
  gallery:
    'album image lightbox photo picture video poster playback sortable thumbnail viewer zoom select several reorder',
  guides: 'docs documentation help manual',
  heading: 'title headline h1 typography',
  heatmap: 'activity contributions grid',
  // Not "delete": who searches for that wants an Alert dialog first.
  'hold-button': 'confirm danger destructive hold long press press and hold slide to confirm',
  'hover-card': 'preview popup',
  input: 'text box field textfield textbox',
  installation:
    'cli fui build get started setup start bun bunx npm rust scanner purge watch minify import cdn enhance tailwindcss utilities standalone formafui init add package jsdelivr download zip bundle',
  'installation?section=html': 'cdn jsdelivr script tag standalone',
  'installation?section=agents':
    'ai agent agents codex claude copilot cursor skill skills markdown llms offline docs check',
  'installation?section=browsers':
    'support supported chrome edge firefox safari typescript types nextjs vite ssr rtl',
  'installation?section=files': 'cdn cors host origin',
  'installation?section=policy': 'csp security trusted types nonce',
  'installation?section=reset': 'tailwind preflight normalize layers specificity',
  item: 'list row',
  kanban: 'board columns drag sortable',
  kbd: 'hotkey shortcut',
  knob: 'dial circular radial rotary slider thermostat volume wheel',
  link: 'anchor hyperlink url external new tab back',
  meter: 'gauge quota ring usage',
  navbar: 'header menu top bar tab bottom floating dock mobile',
  'number-input': 'counter field numberfield quantity spinner stepper',
  'otp-input': 'code pin verification onetimecode',
  'page-header': 'title heading top titlebar toolbar pagehead',
  pagination: 'pages next previous',
  'password-input': 'reveal secret strength login loginform',
  pillbox: 'chip multiselect tag tokens',
  patterns: 'recipes blocks',
  'patterns?section=sign-in': 'login signin loginform',
  'patterns?section=settings-page': 'settings preferences account',
  'patterns?section=story-table': 'bulkactions datatable admin',
  'patterns?section=command-list': 'commandmenu shortcuts tasks',
  'patterns?section=team-access': 'members roles permissions invite',
  'patterns?section=photo-form': 'uploadform attachments gallery',
  popover: 'popup dropdown panel',
  profile: 'account user menu',
  progress: 'spinner loader loading bar percent',
  radio: 'button radiobutton option single choice',
  rating: 'review score stars',
  resizable: 'pane split splitter',
  'rolling-number':
    'animated counter count up ticker odometer digits price balance currency text swap status rollingtext',
  ruler: 'scale tape dial picker weight angle straighten zoom slider range scrubber',
  segmented: 'switcher toggle group view',
  select: 'searchable combobox dropdown listbox picker full width',
  separator: 'divider line rule',
  'server-html': 'backend htmx php rails ssr templates turbo enhance',
  showcase: 'demo examples templates',
  sidebar: 'drawer navigation rail shell menu categories labels chips',
  signature:
    'sign autograph draw drawing handwriting ink pad pen stylus contract agreement esign initials',
  skeleton: 'loading placeholder shimmer',
  slider: 'bars curve distribution filter histogram price range',
  stack: 'layout grid row column flex gap spacing hstack vstack',
  stat: 'kpi metric number sparkline trend statcard filter clickable link',
  stepper: 'progress steps wizard',
  'swipe-list':
    'swipeable row gesture slide reveal actions mail inbox archive delete swipe to delete dismiss undo',
  switch: 'on off toggle',
  table:
    'datatable data grid rows sortable sort columns title order server tabular figures digits numbers date column align saved views createList createColumns selection pages',
  tabs: 'panels views tabbar',
  text: 'paragraph typography prose',
  'tags-input': 'chip keywords labels tag taginput tokens tokenfield',
  textarea: 'multiline text box field textfield',
  'time-picker': '24 hours clock am pm military format data-format',
  timeline: 'activity events history',
  'live-activity':
    'dynamic island status pill upload call progress ongoing background task saving now playing floating',
  timer: 'countdown stopwatch clock pomodoro time left seconds minutes interval deadline undo',
  toast: 'message notification notify undo notifyUndo snackbar flash saved after redirect',
  toggle: 'pressed button',
  wheel: 'drum scroll picker alarm time duration minutes spinner roller barrel',
  theming: 'accent brand color dark mode customize',
  'theming?section=font': 'font family typeface webfont tabular figures dm sans dmsans',
  'theming?section=modes': 'darkmode lightmode appearance system',
  themes:
    'accent appearance brand color dark mode editor looks skins ' + Object.keys(looks).join(' '),
  tokens:
    'color css variables accent dark mode radius theme typography fonts spacing shadow animation motion duration easing',
  tooltip: 'hint tip',
  tree: 'treeview files folders hierarchy outline view',
  'server-html?section=saved': 'flash message notice success after save redirect session toast',
  'server-html?section=sorting': 'sort table server order by column header link',
  'server-html?section=versions':
    'conflict two tabs overwrite lost update optimistic locking version concurrent',
  'uploads?section=gallery': 'album photos stored pictures after upload',
  'validation?section=leaving': 'unsaved changes leave page router beforeunload confirm prompt',
  'uploads?section=more': 'csrf token cors cookies credentials',
  'uploads?section=protocol': 'tus chunks parts offset',
  validation: 'errors invalid messages required submit',
  'week-planner':
    'agenda appointments booking calendar day view diary event calendar rooms schedule scheduler timetable week view',
  'work-steps':
    'agent ai answer assistant chain of thought chat citation llm markdown pour reasoning source sources steps stream streaming thinking tool calls',
};
