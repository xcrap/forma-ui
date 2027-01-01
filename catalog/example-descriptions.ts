export const overviewNames: Record<string, string> = {
  button: 'Button actions',
  tabs: 'Article views',
  checkbox: 'Select all',
  composer: 'Message composer',
  select: 'Option groups',
  input: 'With a prefix',
  badge: 'Status colors',
  avatar: 'Team members',
  accordion: 'Content sections',
  'swipe-list': 'Archive, delete and undo',
  switch: 'Notification settings',
  card: 'Cover story',
  textarea: 'Character count',
  dialog: 'Review dialog',
  radio: 'Choice cards',
  chart: 'Line chart',
  table: 'Editorial queue',
  'file-upload': 'Drop zone',
  kanban: 'Editorial board',
  progress: 'Issue checklist',
  slider: 'Percentage slider',
  'date-picker': 'Date range',
  calendar: 'Single date',
  tooltip: 'Button tooltip',
  'week-planner': 'Studio week',
  'work-steps': 'A question about costs',
  popover: 'Reading settings',
  editor: 'Formatting toolbar',
  command: 'Search commands',
  'card-stack': 'A wallet',
  carousel: 'Collection slides',
  'filter-bar': 'Filter stories',
  'file-picker': 'Photo attachments',
  toast: 'Draft notification',
  separator: 'Section divider',
  field: 'Label and hint',
  autocomplete: 'Island suggestions',
  brand: 'Logo and wordmark',
  breadcrumbs: 'Page hierarchy',
  callout: 'Review reminder',
  'color-picker': 'Swatch palette',
  context: 'Article actions',
  'datetime-picker': 'Publishing date',
  dropdown: 'Navigation menu',
  flag: 'Edition locations',
  heading: 'Page heading',
  'hold-button': 'Deleting something',
  icon: 'Interface icons',
  item: 'Linked item',
  'contents-rail': 'A long article',
  knob: 'How it is now, and how it will be',
  link: 'By itself with an arrow',
  navbar: 'Workspace navigation',
  'otp-input': 'Verification code',
  'page-header': 'Title, count and actions',
  pagination: 'Page numbers',
  'phone-input': 'Contact number',
  pillbox: 'Topic selection',
  profile: 'Author profile',
  signature: 'Agree and sign',
  skeleton: 'Profile placeholder',
  'tags-input': 'Story keywords',
  text: 'Supporting text',
  'time-picker': 'Opening time',
  wheel: 'An alarm, with the hours of sleep',
  timeline: 'Publication history',
  toggle: 'Bookmark',
  gallery: 'Photo album',
  'rolling-number': 'A balance that changes',
  ruler: 'A weight, to one decimal',
  timer: 'A focus session',
  'live-activity': 'Photos on their way',
  dial: 'Upload speed',
};

export const titleFor = (id: string) =>
  (id[0].toUpperCase() + id.slice(1).replaceAll('-', ' '))
    .replace(/^Uk\b/, 'UK')
    .replace(/\bpin\b/, 'PIN');

// One line on when to reach for an example. Keys are the family and variant slug.
export const notes: Record<string, string> = {
  'switch/': 'Inside a card, rows separated by a rule make a self-contained preferences panel.',
  'switch/initially-off':
    'With a title and no description, the switch sits beside its label as one inline field.',
  'switch/leading-switch':
    'Place the switch first when a list of settings should read like a checklist.',
  'switch/mixed-settings':
    'A settings row accepts any small control. Switches and checkboxes align with the title; a select centers against the text.',
  'switch/read-only-preference':
    'A disabled switch keeps showing its state when a policy has made the decision.',
  'checkbox/':
    'A select-all checkbox shows a dash while only some of the options below it are checked.',
  'checkbox/checkbox-cards': 'Cards give each option a larger target and room for a description.',
  'checkbox/checkbox-pills':
    'Pills suit short labels. The whole pill is the target and a tick marks each selection.',
  'checkbox/inline-options': 'Short, related choices can share a single wrapping row.',
  'button/busy-while-saving':
    'Each button is busy by itself while its request runs. It keeps its width and the focus.',
  'button/lined-up-with-the-edge':
    'What is seen of a quiet button lines up with the text around it. The button keeps its size.',
  'card-stack/':
    'Press a card, or pull the one in front down. Each picture says which ink its words need.',
  'card-stack/payment-cards':
    'Cards without a picture take a tone or a solid color. The page hears which one is in front.',
  'card-stack/pile-of-notices':
    'Point at it to look through them, press to keep it open. Each one is an Item and can be dismissed.',
  'card-stack/tickets-in-a-card': 'Two variables make the cards lower for a small place.',
  'card-stack/ten-cards':
    'Behind the front six the cards lie closer, and every name can still be read and pressed.',
  'hold-button/':
    'Hold it to the end, or press it twice. Letting go before that does nothing at all.',
  'hold-button/delete-a-workspace':
    'It is as high as the button above it. The ring and the tick are those of a button too.',
  'hold-button/pay-an-amount':
    'Solid is for the main action of a page. The color goes away under the press and comes back as you hold.',
  'hold-button/beside-other-actions':
    'With an icon alone the ring closes around it. Under a finger it grows, so it can be seen.',
  'hold-button/sign-out-everywhere':
    'The tick stays, because there is nothing left to do here. The message says what comes next.',
  'hold-button/round-with-words': 'For one large action by itself. This one takes a little longer.',
  'input/copy-a-key': 'The button copies the value, and selects it where copying is not allowed.',
  'navbar/day-planner':
    'Scroll, and the bar draws itself together. New grows into its three choices. The few lines of script stand in for a router.',
  'navbar/words-under-every-icon': 'Press the page in view to go back to its top.',
  'navbar/small-over-photographs':
    'With icons alone and nothing behind it. A screen reader still says the words.',
  'slider/price-per-night':
    'Type a price, pull one end, or pull between the two to move both. The fields need no script.',
  'slider/photos-by-year': 'One number more than there are steps, so each bar stands on its year.',
  'slider/trains-by-time': 'The same amounts as one soft curve, with the values in other words.',
  'slider/precise-entry': 'The slider names the field, and both always have the same value.',
  'contents-rail/':
    'Scroll, and the line of each heading lights up in turn. Go near the lines, and they open into the list.',
  'contents-rail/settings-page':
    'A link can lead to anything with an id, such as a group of settings.',
  'contents-rail/beside-a-handbook':
    'In a column of its own the list is always open. Where there is no room for one it folds like the others.',
  'contents-rail/dots-from-the-headings':
    'The list is made from the headings of the recipe, and follows when one comes or goes.',
  'knob/': 'Turn the ring, or press anywhere on it. It is lit from how it is now to what you want.',
  'knob/temperature-by-mode':
    'A value that the page sets glides to its place. Dots are one of three faces.',
  'knob/small-ones-in-a-row': 'From below zero, the ring is lit from the zero at the top.',
  'knob/in-a-settings-card': 'A plain amount needs only a label and a unit.',
  'knob/form-with-reset': 'It is a native range, so the form sends it and takes it back.',
  'knob/in-other-words':
    'A time says more than 75. The needle rests on every full hour as it goes past.',
  'swipe-list/':
    'Pull a message to the left, or point at it. A pull all the way deletes it at once.',
  'swipe-list/done-or-later':
    'One side for what is done, the other for what can wait. In a card the words stand below its title.',
  'swipe-list/round-buttons':
    'Icons alone, for actions that everybody knows. Star and Download leave the file where it is.',
  'swipe-list/a-server-that-can-refuse':
    'The row waits for the answer. Try to remove Ana, and the row comes back.',
  'tabs/': 'The default tabs share one track, so they sit comfortably inside a card.',
  'tabs/pill-tabs': 'Pills carry the accent tint and suit filters above a list.',
  'tabs/underline-tabs':
    'Underline tabs span their container and mark the selected view on a shared rule.',
  'tabs/vertical-navigation':
    'A vertical list places the panel beside it. Up and Down move between tabs.',
  'radio/picture-tiles':
    'For a choice that is easier to see than to read. The whole tile is the target, and arrow keys move between them.',
  'ruler/': 'Slide it, throw it, press a mark, or press the number and type.',
  'ruler/level-a-photo':
    'The photo gets the exact place, also between two steps, so it turns as smoothly as the scale.',
  'ruler/zoom-into-a-photo': 'A small one for a tool. The needle stays, and the scale has an end.',
  'ruler/in-other-words': 'The figures on the scale say the value in the same words.',
  'ruler/form-with-reset': 'It is a native range, so the form sends it and takes it back.',
  'segmented/many-choices':
    'Without a track the words can go on in the next line, so a dense panel shows every choice.',
  'select/': 'Option groups label related choices.',
  'select/compact-select': 'The small size matches small buttons in toolbars and filter rows.',
  'select/choosing-a-person':
    'A picture helps to find a person. Someone who cannot be chosen now stays in the list, with the reason.',
  'select/clearable-choice': 'A clear action appears once an optional choice has been made.',
  'select/multiple-sections': 'In a form the button counts what is chosen, in words of your own.',
  'select/required-selection':
    'A required select marks a missing choice and links its error message.',
  'select/searchable-list': 'Type to filter long lists. Arrow keys move through the matches.',
  'select/several-choices':
    'The list stays open while you tick its rows, and the button says how many there are.',
  'select/with-icons-and-descriptions': 'Icons and descriptions help tell similar options apart.',
  'phone-input/': 'Paste a number from another country, and the list follows its calling code.',
  'phone-input/a-few-countries': 'Up to eight countries need no search.',
  'phone-input/joined-fields':
    'A list that you write yourself also works before the script is there. The number then stands in its international form.',
  'phone-input/short-list-first': 'Put the countries of most visitors on top, and keep the others.',
  'signature/':
    'Draw on the line or type a name. Once it is signed, the ink goes to the start of the line, and Undo takes it back.',
  'signature/starts-with-typing':
    'Where most people have a keyboard. Everybody can still change to the other way.',
  'signature/delivery-receipt':
    'It is a field like the others: with a hint and an error, sent with the form and emptied by Reset.',
  'signature/two-people-sign':
    'A saved drawing comes back from its text, as a picture of the same shape.',
  'signature/in-a-sheet': 'A finger draws, and neither the page nor the sheet moves with it.',
  'tags-input/':
    'Type a word and press Enter, or paste a whole list. Backspace goes back to the last one.',
  'tags-input/known-values-only':
    'Each pill shows the name, and the form sends the code. What is out of stock says why.',
  'tags-input/email-addresses':
    'Every address is checked by itself. A wrong one stays in the field until it is right.',
  'tags-input/suggestions-from-a-server':
    'The page asks with every letter and shows what comes back. New places can still be added.',
  'field/checked-before-sending':
    'Each message appears once its control is left with a mistake, or when the form is sent. It clears as soon as the mistake is fixed.',
  'page-header/a-long-title-and-its-state':
    'The badge follows the last word of the title. The buttons stay on its first line, and go under the text on a phone.',
  'page-header/back-to-the-list':
    'A page of one thing leads back to the list that it is in. One short button stays beside the title on a phone.',
  'link/leaves-the-site':
    'The arrow says that another site follows, and a screen reader says that a new tab opens.',
  'link/quiet-until-the-pointer':
    'Where every word is a link anyway, the line can wait for the pointer.',
  'link/what-it-leads-to':
    'A tone says what waits on the other side. The words and the icon say it as well.',
  'stat/filter-a-list':
    'Each figure is a button that shows its rows. Only one is pressed at a time, and nothing moves.',
  'stat/links-to-the-lists':
    'As links, the figures lead to pages of their own, and aria-current marks the one on screen.',
  'dial/':
    'A script sets the value of each meter. The needle and the number follow by themselves, and turn round when the next value comes on the way.',
  'dial/load-of-four-servers':
    'Small dials beside each other. The one that is out of its range takes a color.',
  'dial/wind-by-the-hour':
    'Half a circle with a scale, drawn as a line. While you drag, the needle keeps up. After an arrow key it is there at once.',
  'dial/warns-when-full':
    'The thresholds of the native meter pick the color, and the line under it says what is wrong.',
  'chart/bills-of-a-month':
    'Point at a bill, or at its name. In another month the parts move to their new sizes, and the names keep their places.',
  'chart/budget-of-a-trip':
    'What is left over is a part as well, in gray. The total stays the same, so only the parts move.',
  'rolling-number/':
    'The digits that stay do not move. The line under the figure rolls as a whole.',
  'rolling-number/in-a-stat':
    'The number is the value of the stat and takes its size, weight and color.',
  'rolling-number/price-and-quantity':
    'Press the buttons and the price rolls. Type, or use the arrow keys, and it is there at once.',
  'rolling-number/status-line':
    'A status around the line, so a screen reader hears each step as it comes.',
  'rolling-number/beside-a-button':
    'Without a size the number is a part of the sentence, and the label is a part of the button.',
  'rolling-number/time-of-departure':
    'A text of your own instead of a value. A later time rolls up, and an earlier one down.',
  'timer/':
    'Start it and press +1 min. In the last ten seconds the ring fills once more, one mark for a sixth of a second.',
  'timer/message-with-undo':
    'As large as the text around it. The message says what happens at the end, and Undo is there until then.',
  'timer/rest-between-sets':
    'The same rest, as the time that is left or the time that is over. Change it while it runs.',
  'timer/steps-of-a-recipe':
    'When a step ends, the next one begins. A script listens to the end and starts it.',
  'live-activity/':
    'Press the pill, and press it again or anywhere else to close it. Cancel, and the pill says that everything is saved.',
  'live-activity/a-call-and-a-break':
    'Two at a time. The newest one speaks, and the other one is a circle beside it until you press it.',
  'live-activity/above-a-bottom-bar':
    'Scroll the list. The pill stays above the bar, and opens upward.',
  'live-activity/from-start-to-end':
    'The same pill says that the photos are there. Open it while they come, and it stays open for the result.',
  'live-activity/saving-in-a-header':
    'In a header it takes its place in the row. Only what needs an answer has a panel.',
  'table/with-a-title':
    'The title starts where the first column does, and names the table for a screen reader.',
  'editor/in-a-form-field':
    'The label, the hint and the message belong to the text, as in every other field. An empty paragraph does not count as an answer.',
  'editor/styles-of-your-own':
    'Name your own marks and paragraph styles in a list, and give each a class or an attribute. The editor keeps those and cleans away every other one, also from what is pasted.',
  'editor/shown-on-the-page':
    'Alignment is saved as data-align here, for a page that allows no style in its markup. Text with the article layout draws it as the editor does. Clean what comes from a form on your server first.',
  'editor/a-few-styles':
    'Give the menu only the styles that a text needs. The caret decides what its button says.',
  'editor/more-formats':
    'Underline, strikethrough, highlight and alignment come one by one, each with its name in the toolbar.',
  'date-picker/typed-period':
    'Write 3 Jun – 10 Jul, 3 to 10 June, yesterday or last 7 days. The form still sends two dates.',
  'date-picker/year-first':
    'The same for everybody, whatever their system does. Type 20270315, or paste a date with a time.',
  'datetime-picker/one-format-for-all':
    'Set on a section, or on the page, the format counts for all the fields inside.',
  'date-picker/guesthouse-stay':
    'For a stay with a shortest and a longest length. Once one day is chosen, the days out of reach are off.',
  'file-upload/sends-in-parts':
    'Pause a file, or lose the connection: it goes on where it was. On this page your browser plays the server, and nothing leaves your computer.',
  'file-upload/form-that-waits':
    'Press the button while photographs are on their way. The form waits for them and goes by itself. Nothing leaves your computer here.',
  'file-upload/smaller-photographs':
    'Choose a photograph from a camera. Its row shows the new name and size, and the form sends that file.',
  'tooltip/names-of-icon-buttons':
    'One attribute on the toolbar shows the name of each icon button. The first hint waits, the next ones do not.',
  'dialog/closes-after-saving':
    'The dialog opens and closes from your own state, and stays open while the request is running.',
  'dialog/opened-from-a-menu':
    'A dialog needs no button of its own. Here a menu item opens it, and focus returns to the menu button.',
  'dialog/confirm-discard':
    'For a question that must be answered, use an alert dialog. It cannot be closed by a click outside.',
  'gallery/':
    'A click opens the picture out of its place in the grid. Without a script it is a link to the file.',
  'gallery/arrange-a-contact-sheet':
    'Drag a picture, hold it first on a touch screen, or use the arrow keys on its handle. The form sends the order.',
  'gallery/choose-several':
    'The bar comes with the first picture that is checked. Hold Shift to take all between two.',
  'gallery/photographs-and-video':
    'Only the poster loads in the grid. Open the clip and press Play. Moving to a photograph pauses it.',
  'gallery/photographs-on-their-way':
    'The places are as large as the pictures will be, so nothing moves when they come.',
  'gallery/pictures-of-an-article':
    'One attribute on the article opens its pictures. Their captions come from the figures.',
  'gallery/rows-of-one-height':
    'Each picture keeps its own shape and the rows fill the width. The size of each picture has to be known.',
  'gallery/stories-with-a-status':
    'The title is the link and covers the whole item. The menu on the picture works by itself.',
  'dropdown/row-actions':
    'Build the menu from a list of items. Each can be an action, a link, a checkbox or a radio choice.',
  'toast/progress-and-result':
    'One message follows a request from start to finish, so results never pile up.',
  'week-planner/':
    'Drag an event, pull its lower edge, or draw a new one in an empty place. The clock of this page stands still at 11:20. Leave out data-now, or now in React, and the line follows the time.',
  'week-planner/rooms-side-by-side':
    'Two bookings cannot share a room: one that is put on another goes back. The cleaning is locked.',
  'week-planner/timetable':
    'Nothing here can be changed, and the HTML looks the same without a script.',
  'week-planner/notes-for-whole-days':
    'What lasts all day is a line above the hours. The days of rest are left out.',
  'week-planner/classes-to-book':
    'Press a class to see how many places are left. The color then shows which ones are yours.',
  'wheel/': 'Throw a drum, press a neighbor, or type the digits. The line below hears every value.',
  'wheel/duration': 'Each number has its unit beside it. The hours end, and the minutes go round.',
  'wheel/day-and-part-of-the-day': 'Any words will do. The drum is as wide as the longest.',
  'wheel/form-with-reset': 'The drums are native selects, and pass by the hours that are off.',
  'work-steps/':
    'Allow it, or not: the answer is another one. The small numbers show where it comes from.',
  'work-steps/asks-before-it-sends':
    'Nothing leaves before somebody says so. The message can be read where the question is.',
  'work-steps/try-a-step-again':
    'The step that failed has its own sign. What is done stays done, also the smaller steps inside.',
  'work-steps/with-a-composer':
    'Ask about holidays or travel, and stop it half way if you like. This page answers by itself, and nothing leaves your computer.',
  'work-steps/table-and-code':
    'The elements of a Markdown renderer go into the answer as they are, with the styles of a text.',
};
