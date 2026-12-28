import type { OriginalId } from './registry';

type ReferenceRow = { react: string; html: string; detail: string };

export const reference: Record<OriginalId, readonly ReferenceRow[]> = {
  button: [
    {
      react: 'variant',
      html: 'data-variant',
      detail: 'Choose primary (default), secondary, ghost or danger.',
    },
    {
      react: 'appearance',
      html: 'data-appearance',
      detail:
        'How much ink it takes: solid, soft, outline, ghost or frameless, which leaves only the words. It wins over the look of the variant.',
    },
    {
      react: 'tone',
      html: 'data-tone',
      detail:
        'What the action means: accent, info, success, warning or danger. A tone colors every variant and appearance.',
    },
    { react: 'size', html: 'data-size', detail: 'Choose sm, md (default) or lg.' },
    {
      react: 'fullWidth',
      html: 'data-full-width',
      detail: 'As wide as its container, for a phone or a narrow panel.',
    },
    {
      react: 'count',
      html: '<span data-part="count">',
      detail: 'A number at the end of the label. A Kbd at the end sits in the same place.',
    },
    {
      react: 'type',
      html: 'type',
      detail: 'The React default is button. In HTML forms, set button, submit or reset explicitly.',
    },
    {
      react: 'disabled',
      html: 'disabled',
      detail: 'Disables activation and removes the button from the tab order.',
    },
    {
      react: 'onClick, returning a promise',
      html: 'data-busy="auto", fui:action',
      detail:
        'The button is busy by itself while the work runs, and a second press does nothing. In HTML the attribute goes on a form or a button. A form that is sent keeps its button busy until the next page is here, so leave it off a form that is answered with a download. A page that sends it itself hands its promise to event.detail.waitUntil(), or calls preventDefault() when there is nothing to wait for.',
    },
    {
      react: 'doneTick',
      html: 'data-done-tick, beside data-busy="auto"',
      detail:
        'Show a tick for a moment when the promise went well, and say so to a screen reader. A handler that catches an error itself has to throw it again, or its button says that it worked. No tick shows when the button has other words by then, is switched off, or was in a dialog that has closed.',
    },
    {
      react: 'loading',
      html: 'aria-busy="true", aria-disabled="true"',
      detail:
        'Show the spinner yourself. In React this wins over the promise and further clicks are ignored. In HTML, block activation in your own handler.',
    },
    {
      react: 'copy, copyFrom',
      html: 'data-copy, data-copy-from',
      detail:
        'Copy a text, or what is in the element with that id. In React, copy can be a function that returns the text or a promise of it. A text that comes later is best passed as undefined until then, like an onClick: a button that gets either without having had it before is made anew and loses the focus. In HTML, an empty data-copy takes the field beside the button. A tick shows for a moment, and fui:copy tells the page. Where the browser does not allow it, the element is selected and the button says so.',
    },
    {
      react: 'iconOnly',
      html: 'data-icon-only',
      detail: 'Make a square button for a single icon. Give it an aria-label.',
    },
    {
      react: 'inset',
      html: 'data-inset',
      detail:
        'Line up the words or the glyph of a ghost or frameless button with the edge around it. Choose start, end or block, or several with a space between them.',
    },
    {
      react: '<ButtonLink href linkAs>',
      html: 'a[data-fui="button"]',
      detail:
        'A link that looks like a button, for going to another page. linkAs takes the link component of your router.',
    },
  ],
  badge: [
    {
      react: 'dot',
      html: 'data-dot',
      detail:
        'A status is a dot and a word, as quiet as the text around it. With an appearance it is a pill again.',
    },
    {
      react: 'tone',
      html: 'data-tone',
      detail:
        'Choose accent, info, success, warning or danger. The older data-variant and variant still work.',
    },
    {
      react: 'appearance',
      html: 'data-appearance',
      detail: 'Choose soft (default), outline, solid or frameless.',
    },
    {
      react: 'size',
      html: 'data-size',
      detail: 'Choose sm, md (default) or lg.',
    },
    {
      react: 'children',
      html: 'Text content',
      detail:
        'Include a short visible label that says the status, such as “Published”, because color alone does not.',
    },
    {
      react: 'count, max',
      html: 'data-count',
      detail:
        'A number in place of words. One digit makes a circle. In React, max turns 120 into 99+.',
    },
    {
      react: 'placement="corner"',
      html: 'data-placement="corner"',
      detail: 'Puts it on the corner of the button or the avatar that it stands in.',
    },
    {
      react: 'href, onClick',
      html: '<a>, <button>',
      detail: 'A badge that can be pressed, such as a filter.',
    },
    {
      react: 'indicator',
      html: 'data-indicator',
      detail: 'An arrow at the end, for a status that opens a menu to change it.',
    },
    {
      react: 'onRemove, removeLabel',
      html: 'button[data-part="remove"]',
      detail:
        'A button that takes it away. In HTML give it an aria-label with the name of the badge.',
    },
  ],
  switch: [
    {
      react: 'size',
      html: 'data-size',
      detail: 'Choose sm, md (default) or lg. The track, thumb and travel scale together.',
    },
    {
      react: '<SettingsRow controlPosition>',
      html: 'data-position on [data-fui="settings-row"]',
      detail:
        'Set leading or trailing to place the switch before or after its label and description.',
    },
    {
      react: '<SettingsGroup>',
      html: 'fieldset[data-fui="settings-group"]',
      detail:
        'Group related rows under a legend. Rows are separated by a hairline and accept a switch, checkbox or select.',
    },
    {
      react: 'data-error-required',
      html: 'data-error-required',
      detail:
        'What to say when a required switch is off. In a settings row the words appear below its description.',
    },
    {
      react: 'defaultChecked',
      html: 'checked',
      detail: 'Sets the initial state. The switch starts off when omitted.',
    },
    {
      react: 'checked, onChange',
      html: 'change event',
      detail:
        'Read the new state from the input’s checked property. Space toggles the focused switch.',
    },
    {
      react: 'name, value',
      html: 'name, value',
      detail: 'A checked switch submits its value with the form. The default value is “on”.',
    },
    {
      react: '<label>',
      html: '<label>',
      detail:
        'Use a stable preference name, such as “Email updates”. React supplies the checkbox type and switch role.',
    },
    {
      react: 'tone',
      html: 'data-tone',
      detail: 'What it means while it is on: accent, info, success, warning or danger.',
    },
    {
      react: 'onLabel, offLabel',
      html: 'data-on, data-off',
      detail:
        'Short words inside the track. Give both. The track is as wide as the longer one, and a screen reader hears the state from the control itself.',
    },
    {
      react: 'mark',
      html: 'data-mark',
      detail: 'A tick or a cross on the thumb, so the state does not depend on color.',
    },
    {
      react: '<SettingsOptions>',
      html: '<div data-part="options"> after a row',
      detail: 'Settings that depend on the row before it. They show while its switch is on.',
    },
    {
      react: '<SettingsGroup layout="cards">',
      html: 'data-layout="cards"',
      detail:
        'Every row and what belongs to it on a sheet of its own. For a page of settings, not for inside a card.',
    },
  ],
  input: [
    {
      react: 'appearance',
      html: 'data-appearance',
      detail:
        'Choose outline (default), soft for a filled ground, underline, or ghost, which shows only the text until someone comes to edit it.',
    },
    {
      react: 'size',
      html: 'data-size',
      detail:
        'Choose sm, md (default) or lg. The type, the padding and the icons go along, and it stays as high as a button of that size.',
    },
    {
      react: '<FormField label hint error>',
      html: 'aria-invalid, aria-describedby',
      detail:
        'Wrap the input to give it a label and messages. An error marks the value as invalid and is read with the input.',
    },
    {
      react: 'type',
      html: 'type',
      detail:
        'Defaults to text. Choose a native type such as email or search for matching browser behavior.',
    },
    {
      react: 'defaultValue',
      html: 'value',
      detail: 'Sets the starting text. Pair value with onChange for a React-controlled field.',
    },
    {
      react: 'required, maxLength',
      html: 'required, maxlength',
      detail: 'Applies the browser’s form constraints. Pair the control with a visible label.',
    },
    {
      react: '<InputGroup size>, <InputAddon>',
      html: 'data-fui="input-group", data-part="addon"',
      detail:
        'Join an input with an icon, a prefix, a unit or a small ghost button in one field. With a tone of success, warning or danger the group also shows its sign.',
    },
    {
      react: 'tone',
      html: 'data-tone',
      detail:
        'What the value means: accent, info, success, warning or danger. For a mistake, set aria-invalid.',
    },
    {
      react: 'clearable, clearLabel, loading',
      html: 'data-fui="input-group" with data-clearable, data-clear-label, data-loading',
      detail:
        'A button that empties the field and sends an input event, the word before the label on that button, and a spinner while the value is being checked. In React, Input takes clearable and loading as well and puts the group around itself, which then has the className and the style. Pass false, not undefined, while there is no button, so the input keeps the focus.',
    },
    {
      react: 'copyable, copyLabel',
      html: 'data-fui="input-group" with data-copyable, data-copy-label',
      detail:
        'A button at the end that copies what is in the field, also in one that is read-only. In React, Input takes copyable as well, with the group around itself.',
    },
    {
      react: 'fullWidth',
      html: 'data-full-width',
      detail:
        'As wide as its container, where a number or a width set further out would make it narrower.',
    },
  ],
  tabs: [
    {
      react: 'appearance',
      html: 'data-appearance',
      detail:
        'One track around all tabs, unless you choose underline or pills. Each style supports horizontal and vertical tab lists.',
    },
    {
      react: 'size, tone, fullWidth',
      html: 'data-size, data-tone, data-full-width',
      detail:
        'Choose sm, md (default) or lg. tone colors the open tab. At full width the tabs share the row. Tabs that do not fit scroll sideways, and fade out where there are more.',
    },
    {
      react: 'items[].icon, items[].count',
      html: '[data-fui="icon"], [data-part="count"]',
      detail: 'An icon before the label and a number after it.',
    },
    {
      react: 'items[].closable, onClose(value)',
      html: '[data-part="close"], fui:tab-close',
      detail:
        'A cross that closes the tab, as Delete does. In React remove the item. In HTML the tab goes with its panel, unless you call preventDefault(). The tab beside it opens.',
    },
    {
      react: 'activation="manual"',
      html: 'data-activation="manual"',
      detail:
        'The arrow keys only move the focus, and Enter opens. For panels that take time to load.',
    },
    {
      react: 'mount',
      html: 'React only',
      detail:
        'By default, "always" renders the contents of every panel. Choose "lazy" to render each panel on its first visit and keep its state, or "active" to unmount its contents when you leave it.',
    },
    {
      react: 'hideList',
      html: 'React only',
      detail:
        'Hide the tab list when another control chooses the panel. For example, on a phone, give a Segmented control and Tabs the same value and onValueChange. The active panel becomes a named region.',
    },
    {
      react: '<TabLinks items label linkAs />',
      html: '<nav data-fui="tabs"> with links',
      detail:
        'The same look for views with an address of their own. Mark the current one with aria-current="page", or current in React.',
    },
    {
      react: 'orientation',
      html: 'aria-orientation on tablist',
      detail:
        'Choose vertical to use Up and Down. Horizontal tabs use Left and Right and follow the reading direction.',
    },
    {
      react: 'value',
      html: 'fui:before-tab-change',
      detail:
        'Pair value with onValueChange to control the active panel in React. Native listeners can cancel the change with preventDefault().',
    },
    {
      react: 'items',
      html: 'role="tab" / "tabpanel"',
      detail:
        'Give each item a unique value, label and content. In HTML, connect tab and panel IDs with aria-controls and aria-labelledby.',
    },
    {
      react: 'label',
      html: 'aria-label on tablist',
      detail:
        'Names the group. Arrow keys move between enabled tabs. Home and End select the first and last.',
    },
    {
      react: 'defaultValue',
      html: 'aria-selected="true"',
      detail: 'Sets the initial selection. The first enabled tab is the fallback.',
    },
    {
      react: 'onValueChange',
      html: 'fui:tab-change',
      detail:
        'Receives the selected value. The bubbling HTML event carries data-value or the tab ID in event.detail.value.',
    },
  ],
  avatar: [
    {
      react: 'name',
      html: 'Initials, aria-label',
      detail:
        'In React the name gives the initials, a color that stays the same for a person, and the accessible name.',
    },
    {
      react: 'src, alt',
      html: '<img>',
      detail:
        'A picture fills the shape. The initials show until it has loaded, and when it cannot.',
    },
    {
      react: 'fit="contain"',
      html: 'data-fit="contain"',
      detail: 'Shows all of a thing, such as a product, on white. By default a picture is cropped.',
    },
    {
      react: 'presence',
      html: 'data-presence, [data-part="presence"]',
      detail:
        'Online, away, busy or offline. The shape of the mark says it as well as its color, and the name is read out with it.',
    },
    {
      react: 'badge={<Badge placement="corner">}',
      html: '[data-fui="badge"][data-placement="corner"]',
      detail:
        'A count, a dot without words or one icon on the corner. It grows with the avatar and comes after the picture. It is not read out, so say what it means in aria-label.',
    },
    {
      react: 'size',
      html: 'data-size',
      detail: 'Choose sm (28px), md (36px, default) or lg (48px), or set --fui-avatar-size.',
    },
    {
      react: 'shape',
      html: 'data-shape',
      detail: 'Choose circle (default), rounded or square.',
    },
    {
      react: 'tone',
      html: 'data-tone',
      detail:
        'Choose sage, ochre, iris, clay, sea or rose to tell people apart. Neutral and accent are for anything else. In React a name picks one of the six.',
    },
    {
      react: '<AvatarGroup max total>',
      html: '[data-fui="avatar-group"][role="group"], [data-part="rest"]',
      detail: 'Overlaps several. After max of them a number says how many more there are.',
    },
    {
      react: 'aria-hidden',
      html: 'aria-hidden',
      detail:
        'When the text beside it already says who it is, hide the avatar from assistive technology.',
    },
  ],
  dialog: [
    {
      react: 'open, onOpenChange(open, { reason })',
      html: 'fui:before-open-change',
      detail:
        'Set open to decide yourself. Every request to open or close arrives in onOpenChange, and nothing happens until open changes. In HTML, call preventDefault() on the event to refuse. Read detail.open to tell which it is.',
    },
    {
      react: 'defaultOpen, onOpenChange(open, { reason })',
      html: 'fui:open-change',
      detail:
        'Without open the dialog keeps its own state and reports every change, however it closed. The event bubbles from the dialog element with the same detail.open.',
    },
    {
      react: 'ref.current.showModal()',
      html: 'dialog.showModal(), dialog.close()',
      detail:
        'Open or close it from a script with the platform’s own methods. They are reported but never refused. Focus returns to the control that was in use.',
    },
    {
      react: 'layout="sheet", side',
      html: 'data-layout="sheet", data-side',
      detail:
        'Anchor the dialog to an edge of the window. Choose start, end (default), top or bottom. Its actions stay in view while the content scrolls.',
    },
    {
      react: 'dismissible',
      html: 'closedby="any | closerequest"',
      detail:
        'In React a click outside closes the dialog by default, so pass false when it holds unsaved input. In HTML it does so only with closedby="any". Escape and the close button always work.',
    },
    {
      react: 'trigger, triggerProps',
      html: 'data-dialog-open',
      detail:
        'Give the trigger a label, or leave it out when something else opens the dialog. Its HTML attribute points to the dialog ID. React accepts button options through triggerProps.',
    },
    {
      react: 'title',
      html: 'aria-labelledby',
      detail: 'Names the modal with a visible heading. React generates and connects the IDs.',
    },
    {
      react: '<DialogClose value="…">',
      html: 'data-dialog-close, value',
      detail:
        'Closes the enclosing dialog. Read the button value from dialog.returnValue in the close event. It takes the props of Button, so variant, size and tone work too.',
    },
    {
      react: 'closeLabel, dismissButton',
      html: 'aria-label on [data-part="dismiss"]',
      detail:
        'The name of the cross, “Close dialog” by default. Leave the cross out with dismissButton={false} when the dialog has its own button to close it. Escape works either way.',
    },
    {
      html: 'data-size="sm | lg"',
      react: 'size="sm | lg"',
      detail:
        'Smaller for a question, larger for a form or a list. Text, padding and corner change with it. A sheet from the top or bottom changes its height.',
    },
    {
      html: 'data-layout="full"',
      react: 'layout="full"',
      detail: 'Takes the whole window, for a task that needs all of it.',
    },
    {
      html: '[data-part="body"], [data-part="footer"]',
      react: '<DialogBody>, <DialogFooter>',
      detail:
        'The body scrolls and the actions stay in view. A line shows on the side where there is more to read.',
    },
    {
      html: 'aria-describedby',
      react: 'description',
      detail: 'One line under the title. It is read out with the title when the dialog opens.',
    },
    {
      html: 'Drag on a touch screen',
      react: 'Drag on a touch screen',
      detail:
        'A finger pushes a sheet back over its edge to close it, from anywhere that does not scroll that way. A sheet with closedby="closerequest" stays put.',
    },
    {
      html: 'detail.reason',
      react: 'onOpenChange(open, { reason })',
      detail:
        'Both events say why: trigger, close, escape, outside or swipe. A change made by a script has no reason. Read it to ask about unsaved input only when it matters.',
    },
  ],
  checkbox: [
    {
      react: 'size, tone',
      html: 'data-size, data-tone',
      detail: 'Set them on one box, or as size and tone on the group for all of them.',
    },
    {
      react: '<CheckboxGroup layout>',
      html: 'data-layout',
      detail:
        'Choose list, cards or pills. A selected card or pill tints its border and background, and a pill shows a tick in place of the box.',
    },
    {
      react: '<CheckboxGroup layout="inline">',
      html: 'data-variant="inline"',
      detail: 'Arrange short choices in a wrapping row with a shared legend.',
    },
    {
      react: '<CheckboxGroup> / <CheckboxOption>',
      html: 'fieldset[data-fui="checkbox-group"] / label[data-part="option"]',
      detail:
        'Name the group with a legend. Add spans with data-part="label" and optional data-part="description" for each choice.',
    },
    {
      react: '<CheckboxGroup required>',
      html: 'data-required on the fieldset',
      detail: 'Ask for at least one choice. A box of its own takes the native required.',
    },
    {
      react: 'data-error-required on <CheckboxGroup>',
      html: 'data-error-required on the fieldset',
      detail:
        'What to say when a required choice is missing. The words appear below the group once someone tries to submit.',
    },
    {
      react: '<CheckboxGroup selectAll>',
      html: 'data-select-all on one checkbox of the group',
      detail:
        'Turns all the others on and off, except the disabled ones, and shows when only some are on. Give it no name, so a form sends only the others. In React, selectAll is its label.',
    },
    {
      react: 'defaultChecked / checked',
      html: 'checked',
      detail:
        'Sets the starting selection. To control it in React, pair checked with onChange and read event.currentTarget.checked.',
    },
    {
      react: 'indeterminate',
      html: 'input.indeterminate',
      detail:
        'Set this DOM property on a box that is neither on nor off. The box that selects all others in a group does it by itself. In React, a box with checked keeps it until you change it.',
    },
    {
      react: 'disabled',
      html: 'disabled',
      detail:
        'Keeps the displayed state while preventing changes. Disabled options are skipped when tabbing and excluded from form submission.',
    },
    {
      react: 'options, name, value, onValueChange',
      html: '—',
      detail:
        'A shorter way to write a CheckboxGroup in React. Each option has a value, a label and maybe a description, an icon or disabled. The function gets the chosen values.',
    },
  ],
  progress: [
    {
      react: 'tone',
      html: 'data-tone',
      detail:
        'Choose info, success, warning or danger for the color of the bar. The accent color is the default.',
    },
    {
      react: 'value',
      html: 'value',
      detail:
        'Shows the completed amount between zero and max. Omit value for an indeterminate indicator.',
    },
    {
      react: 'max',
      html: 'max',
      detail:
        'Sets a positive upper bound. The browser default is 1. Use 100 for percentage values.',
    },
    {
      react: '<label>',
      html: '<label>',
      detail: 'Name the task being measured. Text inside the progress element is fallback content.',
    },
    {
      html: 'data-size="sm | lg"',
      react: 'size="sm | lg"',
      detail: 'How thick the bar is, or how large the ring.',
    },
    {
      html: 'data-layout="ring", --fui-progress-value',
      react: 'layout="ring"',
      detail:
        'The same native element as a ring. In HTML set the variable to the share that is done, from 0 to 1. The script keeps it up to date when value changes.',
    },
    {
      html: 'data-steps, --fui-progress-steps',
      react: 'steps',
      detail: 'Cuts the bar into as many pieces as the work has parts.',
    },
    {
      html: '[data-fui="progress-group"] with [data-part="label"], [data-part="value"]',
      react: 'label, showValue, valueText',
      detail:
        'Puts a name and the amount over the bar, or beside the ring. The label also names the element. valueText replaces the percentage, for example with “2 of 5 files”.',
    },
  ],
  dropdown: [
    {
      react: 'label, triggerProps',
      html: 'button[popovertarget]',
      detail:
        'The trigger names the dropdown and points to the panel ID. React accepts button options through triggerProps. A button with only an icon has no chevron. Add data-indicator="none" to leave it out elsewhere.',
    },
    {
      react: 'children',
      html: '[data-part="panel"][popover]',
      detail:
        'Place links or buttons in the panel. Tab moves between these controls and choosing an action closes the panel.',
    },
    {
      react: 'items[], onSelect(value)',
      html: '[role="menu"], fui:dropdown-select',
      detail:
        'Render a menu from data instead. Arrow keys, Home, End and typing move between rows. The event arrives after the menu has closed and carries detail.value.',
    },
    {
      react: 'items[].textValue, items[].props',
      html: 'data-text on a row',
      detail:
        'What to type to reach a row whose label is more than its name. In React, props adds attributes to one row, such as data-testid.',
    },
    {
      react: 'items[].icon, shortcut, tone, separator',
      html: '[data-fui="icon"], kbd[data-part="shortcut"], data-tone="danger", [role="separator"]',
      detail:
        'Add a leading icon or a key hint, mark a destructive action, or draw a line above a row. Bind the keys yourself. Set disabled or href on an item too.',
    },
    {
      react: 'items[].trailing',
      html: '[data-part="trailing"]',
      detail:
        'A value at the end of the row, such as a balance or a count. The digits line up from row to row, and it is read as part of the row’s name.',
    },
    {
      react: 'items[].items',
      html: '[aria-haspopup="menu"] and [data-part="submenu"]',
      detail:
        'A row can open a menu of its own. It waits for the pointer on its way there, and opens below the row on a narrow screen. The right and left arrow go in and out.',
    },
    {
      react: 'items[].description, items[].keepOpen',
      html: '<small>, data-keep-open',
      detail:
        'Add a second line to a row, or leave the menu open after a choice, for settings that people change together.',
    },
    {
      react: 'size, align="end"',
      html: 'data-size, data-align="end"',
      detail:
        'Choose sm, md (default) or lg for the rows, or line the menu up with the end of its button.',
    },
    {
      react: 'items[].group, kind, checked',
      html: '[role="group"], [role="menuitemcheckbox"], [role="menuitemradio"]',
      detail:
        'Put neighboring rows under a heading. A checkbox row toggles a setting and a radio row is exclusive within its group.',
    },
    {
      react: 'open, defaultOpen, onOpenChange(open, { reason })',
      html: 'fui:before-open-change, fui:open-change',
      detail:
        'Control the panel or follow it. In HTML, refuse the first event with preventDefault() and read detail.open. The reason is trigger, pick, escape, outside or blur. The browser closes popover="auto" on an outside click without asking, so use popover="manual" to refuse that too.',
    },
    {
      react: 'menuLabel',
      html: 'panel.showPopover(), panel.hidePopover()',
      detail:
        'Open the panel from a script with the platform’s own methods. It appears beside the trigger, or where the dropdown sits when it has none. Such a menu takes its name from menuLabel, or aria-label in HTML.',
    },
    {
      react: 'linkAs',
      html: 'a[role="menuitem"]',
      detail: 'Render the rows with an href through the link component of your router.',
    },
  ],
  select: [
    {
      react: 'appearance',
      html: 'data-appearance',
      detail:
        'Choose outline (default), soft for a filled ground, underline, or ghost, which shows only the text until someone comes to edit it.',
    },
    {
      react: 'size',
      html: 'data-size',
      detail:
        'Choose sm, md (default) or lg. The type, the padding and the icons go along, and it stays as high as a button of that size. Use --fui-chevron-inset and --fui-chevron-size to adjust the indicator.',
    },
    {
      react: '<SelectMenu options={…} onValueChange={…}>',
      html: 'data-fui="select-menu", change event',
      detail:
        'Wrap a labeled native select to enable a searchable list. Arrow keys highlight a result, Enter selects it and Escape closes the picker. A name in aria-label does as well as a label. After a script has set the value, dispatch fui:refresh on the root. It stays quick with several thousand options.',
    },
    {
      react: 'clearable',
      html: 'data-clearable',
      detail:
        'Show a clear action when a nonempty option is selected. The native select remains the submitted form field.',
    },
    {
      react: 'description, keywords, icon',
      html: 'data-description, data-keywords, data-icon on option',
      detail:
        'Describe each choice in the list. Filtering matches the label, description and search keywords.',
    },
    {
      react: 'flag, image',
      html: 'data-flag, data-image on option',
      detail:
        'For SelectMenu: what stands before the name, in the list and on the button. A flag takes the two letters of a country, a picture its address. Without a picture that loads, or with an empty address, there is the first letter of the name.',
    },
    {
      react: 'shortLabel',
      html: 'data-short-label on option',
      detail:
        'For SelectMenu: what the button says in place of the label, such as +351 for Portugal (+351). Assistive technology hears the whole label, so it should have the short one in it.',
    },
    {
      react: 'disabled',
      html: 'disabled on option',
      detail:
        'An option that cannot be chosen now stays in the list, faint, and the keys and the pointer pass over it. Say why in its description.',
    },
    {
      react: 'children',
      html: '<option>, <optgroup>',
      detail: 'Give each option a visible label and a value for form submission.',
    },
    {
      react: 'defaultValue',
      html: 'selected on option',
      detail: 'Sets the initial choice. Pair value and onChange to control the selection in React.',
    },
    {
      react: 'multiple',
      html: 'multiple',
      detail:
        'Allows several selections. Supply an array for a React defaultValue or value when enabled. SelectMenu stays one button: its list is open while rows are ticked, the button says the one label or how many there are, and the form sends the name once for each. A filter bar applies them when the list closes.',
    },
    {
      react: 'group',
      html: '<optgroup label>',
      detail:
        'Name a group of options. Both the native select and the select menu show the label above its options.',
    },
    {
      react: 'loading, emptyLabel',
      html: 'data-loading, data-empty-label',
      detail: 'Say that options are on their way, or that no option matches the search.',
    },
    {
      react: 'data-search-label, data-clear-label, data-loading-label, data-count-label',
      html: 'data-search-label, data-clear-label, data-loading-label, data-count-label',
      detail:
        'Translate the search field, the word before the label on the clear button, the loading message, and what the button says of several choices, such as {count} people.',
    },
    {
      react: '<Select>',
      html: 'select[data-fui="select"]',
      detail:
        'On a desktop, browsers that let a page style the list of a native select, such as Chrome and Edge from version 135, draw it in your theme. Others, and touch devices, open the list of the system. Use the select menu where the list has to look the same everywhere.',
    },
    {
      react: 'tone, fullWidth',
      html: 'data-tone, data-full-width',
      detail:
        'What the value means, and as wide as its container in a row where it would be as wide as its value. In a form it is the other way round: fullWidth={false}, or data-full-width="false", makes it as wide as its value.',
    },
    {
      react: 'layout="inline"',
      html: 'data-layout="inline"',
      detail:
        'For SelectMenu: the label stands inside the button, before the value, as in a filter above a list. One that is in use is tinted.',
    },
    {
      react: 'search',
      html: 'data-search',
      detail:
        'For SelectMenu: always (default), auto for a search field over nine options or more, or never. Without one, type the first letters.',
    },
    {
      react: 'style',
      html: '--fui-select-list-height',
      detail:
        'For SelectMenu: how high the list gets before it scrolls, 15.5rem without it. Set it on SelectMenu, on something around it or on the page.',
    },
    {
      react: 'filter={false}, onSearchChange',
      html: 'data-filter="none", fui:search',
      detail:
        'For SelectMenu: let the server find the options. Listen to the search, whose detail is { query }, and replace the options.',
    },
  ],
  card: [
    {
      react: 'layout="panel"',
      html: 'data-layout="panel"',
      detail:
        'Use the panel layout to compose sections on one sheet. They share one inset, and space keeps them apart.',
    },
    {
      react: 'CardHeader, CardBody, CardFooter',
      html: 'data-part="header", "body", "footer"',
      detail:
        'Place these sections directly inside the panel in reading order. All three are optional.',
    },
    {
      react: '<CardTitle level>, <Description>',
      html: '[data-part="title"], [data-part="description"]',
      detail:
        'The title and the quieter text under it. Both can also stand outside a card, for example in a stack. The title is an h3 unless you say another level, such as an h1 on a page that is only a card to sign in. It looks the same at each level.',
    },
    {
      react: 'children',
      html: 'Child elements',
      detail: 'Group a heading and its related content. The React wrapper renders a div.',
    },
    {
      react: 'className',
      html: 'class',
      detail:
        'Apply a class to customize the surface. Set --fui-card-padding in your CSS to override the inset derived from the global spacing scale.',
    },
    {
      html: 'data-size="sm | lg"',
      react: 'size="sm | lg"',
      detail: 'Changes the padding, the corner and the title.',
    },
    {
      html: 'data-appearance="outline | soft | frameless"',
      react: 'appearance',
      detail:
        'Raised is the default. Outline has no shadow, soft is a filled ground, and frameless leaves only the content.',
    },
    {
      html: 'data-tone',
      react: 'tone',
      detail:
        'Colors the border, and the ground of a soft card. Say in words what the color means.',
    },
    {
      html: 'a[data-part="link"]',
      react: '<CardLink href>',
      detail:
        'A link in the title that covers the card, so all of it can be pressed. Other links and buttons inside keep working.',
    },
    {
      html: 'data-selected, or a radio or checkbox inside a label',
      react: 'selected',
      detail:
        'Marks a chosen card. A <label data-fui="card"> around a radio or a checkbox marks itself.',
    },
    {
      html: '[data-part="actions"] in the header',
      react: '<CardHeader actions>',
      detail: 'Buttons at the end of the header. They go under the title where both do not fit.',
    },
    {
      html: 'data-layout="media"',
      react: 'layout="media"',
      detail:
        'A picture with data-part="cover" stands beside the text, and above it in a narrow place.',
    },
    {
      html: 'data-full-width, data-flush',
      react: 'fullWidth, <CardBody flush>',
      detail:
        'As wide as its container, and a body without padding for a table or a list that brings its own.',
    },
  ],
  accordion: [
    {
      react: 'indicatorPosition',
      html: 'data-indicator-position',
      detail: 'Choose leading or trailing for the disclosure indicator.',
    },
    {
      react: 'items',
      html: '<details> / <summary>',
      detail:
        'Each item has a unique value, a title and content. Use summary as the first child of each details element.',
    },
    {
      react: 'defaultValue',
      html: 'open',
      detail:
        'Opens the matching item at the start. Pass an array to open several. Without it the sections start closed.',
    },
    {
      react: 'exclusive',
      html: 'name on details',
      detail:
        'Defaults to false. To allow one open section, give all items the same name, unique to that group. React derives it from id when you pass one.',
    },
    {
      html: 'data-size="sm | lg"',
      react: 'size="sm | lg"',
      detail: 'Changes the height and the text of the titles.',
    },
    {
      html: 'data-appearance="outline | soft"',
      react: 'appearance',
      detail:
        'One frame around all sections, or a filled ground. Lines between the sections are the default.',
    },
    {
      html: 'data-layout="separate"',
      react: 'layout="separate"',
      detail: 'With an appearance, gives each section a frame of its own.',
    },
    {
      html: 'data-indicator="plus | none"',
      react: 'indicator',
      detail: 'A plus that turns into a minus, or no sign at all. The chevron is the default.',
    },
    {
      html: '[data-part="icon"], [data-part="description"] in summary',
      react: 'items[].icon, items[].description',
      detail: 'A sign before the title, and a quieter line under it.',
    },
    {
      html: 'data-disabled, aria-disabled="true" and tabindex="-1" on summary',
      react: 'items[].disabled',
      detail: 'Shows the title and keeps the section closed.',
    },
    {
      html: 'fui:accordion-change',
      react: 'value, onValueChange(values)',
      detail:
        'Reports { value, open, values } after a change, and in React the values of all open rows. There, pass value to decide yourself what is open. In HTML, call preventDefault() on fui:before-accordion-change to refuse.',
    },
  ],
  field: [
    {
      react: '<FormField label>',
      html: 'data-fui="field", <label for>',
      detail:
        'Put one control or group of choices inside. React connects the label, hint and error to it, and in HTML you write the matching ids yourself. A label cannot point at a group, so name a fieldset with aria-labelledby.',
    },
    {
      react: 'hint, error',
      html: '<small data-part="hint | error" id>',
      detail:
        'Text below the control. An error also marks the control as invalid. In HTML, set aria-describedby and aria-invalid. There the error of the server goes with the next change of the control. In React it stays until you take it away.',
    },
    {
      react: 'required, optional',
      html: 'required, data-part="required | optional"',
      detail:
        'Mark the label, and make the control required. Of a CheckboxGroup or a Pillbox, one choice is then required. Pass optional a word of your own if you like.',
    },
    {
      react: 'id',
      html: 'id',
      detail:
        'The id of the control. The ids of the hint and error start with it. An id on the control itself wins. React makes one up when there is none.',
    },
    {
      react: 'layout',
      html: 'data-layout',
      detail:
        'Use stacked for a label above the control or inline to align them on one row. Set --fui-field-label-width on the form to line all controls up. Then a label moves above its control where there is no room for both.',
    },
    {
      react: '<Field>',
      html: 'Direct child elements',
      detail: 'The same frame without the wiring, for a label row or controls of your own.',
    },
    {
      react: 'messages={{ required, type, pattern, short, long, min, max, step, bad, any }}',
      html: 'data-error-required | type | pattern | short | long | min | max | step | bad, data-error',
      detail:
        'What to say when a rule of the control is broken. Write them on the control or on the field. data-error, any in React, covers every rule without words of its own. Without them the browser’s own sentence is used.',
    },
    {
      react: 'showProblem, clearProblem, reportProblems',
      html: 'showProblem(control, { message }), clearProblem(control), reportProblems(form)',
      detail:
        'Import these from the core package to report a problem from a script, such as an answer from the server. A broken rule needs none of them: its message appears when the control is left or the form is sent, focus goes to the first problem, and the message clears once it is fixed. The error prop in React gives way to a broken rule and returns once that is fixed. form.reportValidity() does the same as reportProblems(form). Use showProblem(control) in place of control.reportValidity(), which shows nothing by itself.',
    },
    {
      react: 'size, tone, appearance',
      html: 'data-size, data-tone, data-appearance',
      detail: 'They reach every control inside, so a form is changed in one place.',
    },
    {
      react: 'showCount, characterLimit',
      html: '<small data-part="count" data-limit>',
      detail:
        'Count the characters against maxlength, which stops the typing. A limit lets people go over it, says by how much and holds the form back. A screen reader says the limit with the field, and how much is left once the end is near.',
    },
    {
      react: 'hideLabel',
      html: 'data-label="hidden"',
      detail:
        'Keep the label for assistive technology, where the place already says what the control is.',
    },
  ],
  textarea: [
    {
      react: 'appearance, tone',
      html: 'data-appearance, data-tone',
      detail:
        'Choose outline (default), soft for a filled ground, underline, or ghost, which shows only the text until someone comes to edit it.',
    },
    {
      react: 'size',
      html: 'data-size',
      detail: 'Choose sm, md (default) or lg.',
    },
    {
      react: 'resize',
      html: 'data-resize',
      detail:
        'Choose auto to keep it as tall as its text, fixed to keep the configured height, or vertical to let the reader resize the field. A browser that cannot size it by its text keeps the handle.',
    },
    {
      react: 'defaultValue',
      html: 'Text between tags',
      detail: 'Sets the initial content. Pair value with onChange for controlled editing in React.',
    },
    {
      react: 'rows',
      html: 'rows',
      detail: 'Sets the preferred number of visible lines. The control allows vertical resizing.',
    },
    {
      react: 'maxLength, required',
      html: 'maxlength, required',
      detail:
        'Applies native length and presence constraints. Include a visible label for the control.',
    },
    {
      react: 'maxRows',
      html: '--fui-textarea-max-height',
      detail: 'How far it grows with resize set to auto. Then it scrolls.',
    },
    {
      react: 'fullWidth',
      html: 'data-full-width',
      detail: 'As wide as its container, where a width set further out would make it narrower.',
    },
  ],
  toast: [
    {
      react: 'notifyUndo(message, { undo })',
      html: 'notifyUndo(message, { undo })',
      detail:
        'Import from formafui/undo. After an action succeeds, offer its reversal for ten seconds. Hover and focus pause the timer. Only pressing Undo calls your function, at most once. It can return a promise. Throw or reject to show an error. Pass label, pending, success and error to translate the messages.',
    },
    {
      react: '<ToastTrigger targetId message>',
      html: 'data-toast-target, data-message',
      detail:
        'Point a button at a mounted toast region and give it the text to announce. ToastTrigger takes the props of Button too. Its tone is the tone of the message.',
    },
    {
      react: 'tone',
      html: 'data-tone',
      detail:
        'Choose neutral (default), success, warning, danger or info. Every tone except neutral adds an icon.',
    },
    {
      react: 'description',
      html: 'data-description',
      detail: 'Add a second, quieter line below the message.',
    },
    {
      react: 'duration',
      html: 'data-duration',
      detail:
        'Set the time on screen in milliseconds. The default is 5000, and 20000 for a message with an action. Hover or focus pauses it. Zero keeps the message until it is dismissed, also when newer ones arrive.',
    },
    {
      react: '<ToastRegion ref={ref}>',
      html: '[data-fui="toast-region"]',
      detail:
        'Mount the live region before posting messages. In HTML, add role="status" and aria-atomic="true".',
    },
    {
      react: '<ToastRegion>{message}</ToastRegion>',
      html: '[data-fui="toast"] in the region',
      detail:
        'A message that the server has written, such as “Saved” after a redirect, with its words in data-part="content". The page shows it without a script. With it, the message gets a button to close it, goes after data-duration, and does not come again after Back. In React it is a child of the region, with the same attributes, and also shows when it comes later. The guide on HTML from a server has both.',
    },
    {
      react: 'notify(ref.current, text, options)',
      html: 'notify(region, text, options)',
      detail: 'Import notify from core. The function it returns dismisses this message.',
    },
    {
      react: 'const toast = notify(…); toast.update(text, options)',
      html: 'toast.update(text, options)',
      detail:
        'Change a message in place. It appears again if it was already dismissed. Pass loading: true for a spinner.',
    },
    {
      react: 'notify.promise(ref.current, promise, texts)',
      html: 'notify.promise(region, promise, texts)',
      detail:
        'Show texts.loading until the promise settles, then texts.success or texts.error in the same place. Each outcome is a string, an object with message and options, or a function of the result. Returns the same promise.',
    },
    {
      react: '{ action, dismissible, closeLabel }',
      html: '{ action, dismissible, closeLabel }',
      detail:
        'Options for notify. Add one button with a label and onClick, or one link with a label, href and target. Leave out the close button, or rename it. F6 moves the focus to the messages, first to the newest action. The next press goes on to an open action bar, and the last one back to where you were.',
    },
    {
      html: 'data-position on the region',
      react: '<ToastRegion position>',
      detail:
        'Choose top, top-start, top-end, bottom, bottom-start or bottom-end (default). Messages come from the nearest edge, and a finger pushes them back over it.',
    },
    {
      html: 'data-stack, data-limit',
      react: 'stack, limit',
      detail:
        'Lay the messages on a pile that opens under the pointer or the focus, and set how many show at once. The default is 3 in a row.',
    },
    {
      html: 'data-appearance="solid"',
      react: 'appearance="solid"',
      detail: 'Ink instead of a panel, or the full color of a message with a tone.',
    },
    {
      html: 'data-action, fui:toast-action',
      react: 'action, onAction(event)',
      detail:
        'Adds one button, such as Undo, to a message that a button shows. The event comes from that button, or from the region when the button has left the page, with the button as detail.trigger. preventDefault() keeps the message.',
    },
    {
      html: 'data-action-href, data-action-target',
      react: 'actionHref, actionTarget',
      detail:
        'Makes the action a link, such as View, that looks the same. The message closes when it is followed. With preventDefault() on the event it stays, and the link is not followed.',
    },
    {
      html: 'notify(text, options)',
      react: 'notify(text, options)',
      detail:
        'Without a region it uses the one on the page, or adds one. Pass id to replace an earlier message, progress from 0 to 1 for a bar, and onDismiss to learn why it went.',
    },
  ],
  table: [
    {
      react: 'children',
      html: '<thead>, <tbody>, <th>, <td>, <caption>',
      detail:
        'Use native table elements. Set scope="col" or scope="row" on headers to identify the cells they describe.',
    },
    {
      react: 'appearance',
      html: 'data-appearance',
      detail:
        'By itself a table lies on the page or the card without a box, in line with the text around it. Choose framed for one that stands on a colored page, or striped for wide rows without lines.',
    },
    {
      react: 'size, density',
      html: 'data-size, data-density="compact"',
      detail: 'Rows are 49px high, 41 at sm and 59 at lg. Compact makes any of them lower.',
    },
    {
      react: 'dividers',
      html: 'data-dividers="rows | grid | none"',
      detail: 'Lines between the rows (default), between the columns as well, or none.',
    },
    {
      react: 'data-numeric on <th>, <td>',
      html: 'data-numeric on <th>, <td>',
      detail:
        'Align a column of numbers to the end. Put it on the header too. Numbers and dates in a <time> use tabular figures when the font has them. Dates stay at the start. If your font lacks digits of equal width, set --fui-font-numeric to one that has them.',
    },
    {
      react: '<TableScroll sticky>',
      html: '[data-fui="table-scroll"], data-sticky="head | column | both"',
      detail:
        'Lets a wide table scroll sideways inside its own container. The head, the first column or both can stay in place. Set --fui-table-height on it for the height at which the rows start to scroll.',
    },
    {
      react: '<TableFrame title description actions level>',
      html: '[data-part="header"] > [data-part="heading"] > [data-part="title"]',
      detail:
        'What the table is, in line with its first column, and buttons at the end of the last one. The title is a heading, an h2 by default, so that it can be found in the outline of the page. It names the table as well: point aria-labelledby of the table at its id, as React does unless the table has an aria-label. Use either this or a <caption>, which scrolls with the columns and holds no buttons.',
    },
    {
      react: '<TableFrame toolbar footer>',
      html: '[data-fui="table-frame"], [data-part="toolbar"], [data-part="footer"]',
      detail:
        'One sheet for the tools, the table and the pages. Inside a card, or with appearance="frameless", it has no box of its own.',
    },
    {
      react: 'useList(options)',
      html: 'createList(options)',
      detail:
        'Import useList from formafui/react or createList from formafui/list. Name the allowed filters and sort keys, then use list.setFilters, list.setSort and list.setPage. A minus sign sorts in reverse. Your app supplies the rows. In HTML, list.subscribe(render) returns a function that stops listening.',
    },
    {
      react: 'useEffect(() => list.connect(), [list])',
      html: 'const stop = list.connect()',
      detail:
        'Follow the address, including Back and Forward. Pass { replace: true } while typing to reuse a history entry. Call stop when the list leaves the page. For server rendering, pass the initial query string as initial.',
    },
    {
      react: 'list.saveView(name), list.href()',
      html: 'list.saveView(name), list.href()',
      detail:
        'Save or update a view, then applyView, renameView or deleteView by name. Provide storage and a key to remember views. A shared link includes the sort, page size and allowed filters. It always leaves out the page and selection. To include a search term, list its field in viewFilters.',
    },
    {
      react: 'list.selectPage(visible, checked)',
      html: 'list.selectPage(visible, checked)',
      detail:
        'Give each row a stable ID. Keep the selection across pages and sorting, or call list.selectAll() to select every match. When list.selection.all is true, ids contains only the exceptions. Changing filters or applying a saved view clears the selection.',
    },
    {
      react: 'useColumns(keys, options), <ColumnManager columns labels>',
      html: 'createColumns(table, { panel, storageKey })',
      detail:
        'In HTML, import from formafui/columns. Give each movable header a data-key and keep fixed ones unkeyed or mark them data-fixed. Pass a Popover surface as panel. Call destroy() when done. In React, render headers and cells in columns.visible order and put ColumnManager in a modal Popover.',
    },
    {
      react: 'storageKey, narrowHidden, narrowAt',
      html: 'storageKey, narrowHidden, narrowAt',
      detail:
        'Remember one column order and separate visibility for wide and narrow layouts. narrowHidden lists the keys hidden at first on small screens. The default matches cards at 34rem and below. Set narrowAt to switch below another width in rem. React uses the window width unless you pass narrow.',
    },
    {
      react: 'selectable, selection, selected, onSelectedChange',
      html: 'data-selectable, [data-part="selection"]',
      detail:
        'A checkbox in the first column selects a row, the one in the head selects all, and Shift with a click selects a range. The selection bar takes the place of the tools. In HTML listen for fui:table-select with { values }. If you announce a total across pages, call event.preventDefault() to silence the count for the current page. The selection stays in place.',
    },
    {
      react: '<TableCount>',
      html: '[data-part="count"]',
      detail: 'In the selection bar: the number of checked rows, which the script writes.',
    },
    {
      react: '<TableFrame selectionCount>',
      html: 'data-selection-count on the table frame',
      detail:
        'The number selected across all pages. The selection bar stays open even on a page where no row is checked. The checkbox in the head still selects only this page. Have the Clear button clear every page in your list.',
    },
    {
      react: 'sortable, onSort',
      html: 'data-sortable, th > button',
      detail:
        'A press on a header sorts the rows on the page, and rows that come later go where they belong. A column with data-numeric on its header sorts by number, and what is no number goes last. For dates and other values that do not sort as they are written, put one that does in data-value on the cell, such as 2026-03-01. To order them yourself, prevent fui:table-sort or pass onSort. Both get { column, key, direction }, where key is the data-key of the header.',
    },
    {
      react: '<TableSortHeader direction onSort>',
      html: 'th > button, aria-sort on the sorted th',
      detail:
        'A header that only shows the direction, for a table that your own code or your server sorts. In a form, the button sends its name and value. The guide on HTML from a server has an example.',
    },
    {
      react: 'resizable, onColumnResize',
      html: 'data-resizable',
      detail:
        'Drag the end of a header to set the width of its column, or use the arrow keys on it. A click on it shows two buttons for who cannot drag. Enter or a double click makes it as wide as its longest text. fui:table-resize tells { column, key, width } once the width is set.',
    },
    {
      react: '<TableExpand>, <TableDetail>',
      html: 'button[data-part="expand"][aria-controls], tr[data-part="detail"]',
      detail:
        'A row under a row, for what most people do not need to see. The arrow in the first cell opens it. Its words start under the name. data-full-width on it, or fullWidth in React, gives it the whole width, such as for a table.',
    },
    {
      react: 'The same event, through a ref',
      html: 'fui:table-expand',
      detail:
        'Sent before a row opens or closes, with { id, open }, where id is that of the detail row. preventDefault() leaves it as it is.',
    },
    {
      react: '<TableRow tone muted selected>',
      html: 'data-tone, data-muted, aria-selected on tr',
      detail:
        'Color a row that needs attention, step back from one that is over, or mark the chosen one.',
    },
    {
      react: 'a[data-part="row-link"]',
      html: 'a[data-part="row-link"]',
      detail:
        'A link in the first column that the whole row follows. Other links and buttons in the row still work.',
    },
    {
      react: 'th, td with data-part="actions"',
      html: 'th, td with data-part="actions"',
      detail:
        'The last column, as narrow as its buttons. Its header has words that only a screen reader says.',
    },
    {
      react: 'hover',
      html: 'data-hover',
      detail:
        'A row answers the pointer when it can be selected, opened or followed. Set it for rows that your own code makes pressable, or set it to false.',
    },
    {
      react: 'narrow="cards"',
      html: 'data-narrow="cards"',
      detail:
        'On a phone each row becomes a block, with the names of the columns beside the values. The table has to stand in a table-scroll. Set --fui-table-label-width for the names beside form fields.',
    },
    {
      react: 'fields="quiet"',
      html: 'data-fields="quiet"',
      detail:
        'Inputs and selects in the cells look like the text around them until the pointer or the keys reach them.',
    },
    {
      react: 'data-hide-below on <th>, <td>',
      html: 'data-hide-below="sm | md | lg" on <th>, <td>',
      detail:
        'A column that a narrow table can do without. It goes when the table-scroll around the table is narrower than 34, 48 or 64rem.',
    },
    {
      react: 'loading',
      html: 'aria-busy="true"',
      detail: 'New rows are on their way. The old ones stay and step back under a moving line.',
    },
    {
      react: '<TableEmpty columns title>',
      html: 'td[data-part="empty"][colspan]',
      detail: 'Explain an empty table in one row that spans its columns.',
    },
  ],
  separator: [
    {
      react: 'stroke',
      html: 'data-stroke',
      detail: 'Choose solid or dashed. Both styles work horizontally and vertically.',
    },
    {
      react: 'orientation',
      html: 'aria-orientation="vertical"',
      detail: 'Render a vertical divider between related inline items.',
    },
    {
      react: '<Separator />',
      html: '<hr data-fui="separator">',
      detail: 'Marks a thematic break between neighboring sections. Renders a horizontal rule.',
    },
    {
      react: 'className',
      html: 'class',
      detail:
        'Apply a class to adjust spacing or border styling. The default block margin is 1rem.',
    },
    {
      html: '<div data-fui="separator"><span>or</span></div>',
      react: '<Separator>or</Separator>',
      detail:
        'A word or two between the lines. It is a div then, because the text inside an hr is not read out.',
    },
    {
      html: 'data-align="start | end"',
      react: 'align',
      detail: 'Puts the words at one end of the line.',
    },
    {
      html: 'data-tone',
      react: 'tone',
      detail: 'Colors the line and its words, for example over the first unread message.',
    },
  ],
  'filter-bar': [
    {
      react: 'action, method',
      html: 'action, method',
      detail:
        'The form defaults to GET. Set action to the listing URL so filter values can be bookmarked.',
    },
    {
      react: 'children',
      html: 'Named form controls',
      detail:
        'Compose inputs, selects and a submit button. Each control’s name becomes a query parameter on GET submission.',
    },
    {
      react: 'aria-label',
      html: 'aria-label on search',
      detail:
        'Name the search landmark when a page has several. The React component forwards this name to the form and its search wrapper.',
    },
    {
      react: 'layout="toolbar"',
      html: 'data-layout="toolbar"',
      detail:
        'One row over a list, with every filter as wide as its words. Under 40rem they share the width.',
    },
    {
      react: 'autoSubmit',
      html: 'data-auto-submit',
      detail:
        'Apply a filter as soon as it is chosen, and a search after a short pause or with Enter. Without JavaScript the form needs its own submit button.',
    },
    {
      react: 'autoSubmit="choices"',
      html: 'data-auto-submit="choices"',
      detail:
        'For a list that the server sends with a new page, which would come while somebody still types. Choices apply at once, and a text with Enter or when it is cleared. A new page starts without focus. To bring somebody back to the search, write autofocus on it while it has a value, and put the caret after the text with setSelectionRange().',
    },
    {
      react: '<input type="hidden" data-part="value">',
      html: 'input[type="hidden"][data-part="value"]',
      detail:
        'Where a control of your own keeps its value. It counts as a filter, applies when a script writes into it, and gets a fui:refresh event when the bar has emptied it or put it back. In React, set your state from params in onFilterChange. Hidden inputs without data-part="value", such as a token, a page number or the sort order, are sent, but neither counted nor cleared.',
    },
    {
      react: 'onFilterChange(event)',
      html: 'fui:filter-change',
      detail:
        'Comes before the form is sent, with { params, count } in event.detail. Empty filters are left out of both the params and the address. Prevent it to filter in the page.',
    },
    {
      react: '<Button data-part="clear" hidden>',
      html: '[data-part="clear"]',
      detail: 'Empties every filter. The button shows only while one is in use.',
    },
    {
      react: '<MoreFilters>',
      html: '[data-fui="popover"][data-part="more"]',
      detail:
        'A panel for the filters that few people need. Its own submit button applies them together, closing it puts them back, and [data-part="count"] on the button says how many are in use.',
    },
    {
      react: '<MoreFilters trigger applyLabel clearLabel>',
      html: 'Text of the buttons',
      detail: 'The words on the button that opens the panel, and on the two at its foot.',
    },
    {
      react: '<MoreFilters defaultOpen onOpenChange>',
      html: 'fui:open-change',
      detail: 'Start with the panel open, and hear when it opens or closes.',
    },
    {
      react: '<MoreFilters triggerProps side align narrow>',
      html: 'The options of a popover',
      detail:
        'It takes all options of a popover, such as the side it opens on, props for its button, and narrow="sheet" for a panel at the foot of a phone.',
    },
    {
      react: 'size',
      html: 'data-size',
      detail: 'One size for every field and button in the bar: sm, md (default) or lg.',
    },
  ],
  'file-picker': [
    {
      react: 'label, hint',
      html: '<label>, aria-describedby, <ul data-file-list>',
      detail:
        'The label names the input. React links the optional hint to the control and adds an asterisk when required. In HTML, the empty list takes the chosen files, each with a button that removes it.',
    },
    {
      react: 'accept, multiple',
      html: 'accept, multiple',
      detail:
        'Suggest allowed file types with accept. Set multiple to let the user choose more than one file. A second choice then adds to the first.',
    },
    {
      react: 'onChange',
      html: 'change event',
      detail:
        'Read the selected files from the input’s files property. Removing a row or dropping files updates it and sends the same event.',
    },
    {
      react: 'browseLabel, emptyLabel',
      html: 'data-browse-label, data-empty-label',
      detail:
        'Change the words on the button and beside it. The browser’s own file button is still there without JavaScript.',
    },
    {
      react:
        'data-file-label, data-files-label, data-drop-label, data-remove-label, data-refused-label',
      html: 'data-file-label, data-files-label, data-drop-label, data-remove-label, data-refused-label',
      detail:
        'Translate the words for one file and for several in the count, the hint while files are dragged over it, the word before the name on a remove button, and the message before the names of refused files.',
    },
    {
      react: 'name',
      html: 'name',
      detail:
        'Sets the file field’s submission name. Use a POST form with multipart/form-data when sending files to a server.',
    },
    {
      react: 'size, appearance, tone',
      html: 'data-size, data-appearance, data-tone',
      detail: 'The same as for an input, so it stands in a row with one.',
    },
  ],
};
