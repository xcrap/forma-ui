import type { OriginalId } from './registry';

type ReferenceRow = { react: string; html: string; detail: string };

export const reference: Record<OriginalId, readonly ReferenceRow[]> = {
  button: [
    {
      react: 'variant',
      html: 'data-variant',
      detail: 'Choose primary (default), secondary, ghost or danger.',
    },
    { react: 'size', html: 'data-size', detail: 'Choose sm, md (default) or lg.' },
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
      react: 'loading',
      html: 'aria-busy="true", aria-disabled="true"',
      detail:
        'Show a spinner while the action runs. React ignores further clicks. In HTML, block activation in your own handler.',
    },
    {
      react: 'iconOnly',
      html: 'data-icon-only',
      detail: 'Make a square button for a single icon. Give it an aria-label.',
    },
    {
      react: '<ButtonLink href>',
      html: 'a[data-ui="button"]',
      detail: 'A link that looks like a button, for going to another page.',
    },
  ],
  badge: [
    {
      react: 'size',
      html: 'data-size',
      detail: 'Choose sm, md or lg. A dot or child icon can accompany the label.',
    },
    {
      react: 'dot',
      html: 'data-dot',
      detail: 'Add a small marker that inherits the semantic color.',
    },
    {
      react: 'appearance',
      html: 'data-appearance="outline"',
      detail: 'Choose soft, outline or solid with any semantic badge color.',
    },
    {
      react: 'variant',
      html: 'data-variant',
      detail: 'Choose neutral (default), success, warning, danger or info.',
    },
    {
      react: 'children',
      html: 'Text content',
      detail: 'Include a short visible label that identifies the status, such as “Published”.',
    },
  ],
  switch: [
    {
      react: 'controlSize',
      html: 'data-size',
      detail: 'Choose sm, md (default) or lg. The track, thumb and travel scale together.',
    },
    {
      react: '<SettingsRow controlPosition>',
      html: 'data-position on [data-ui="settings-row"]',
      detail:
        'Set leading or trailing to place the switch before or after its label and description.',
    },
    {
      react: '<SettingsGroup>',
      html: 'fieldset[data-ui="settings-group"]',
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
  ],
  input: [
    {
      react: 'controlSize',
      html: 'data-size',
      detail: 'Choose sm, md or lg. Sizes follow the global control height.',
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
      html: 'data-ui="input-group", data-part="addon"',
      detail: 'Join an input with an icon, a prefix, a unit or a small ghost button in one field.',
    },
  ],
  tabs: [
    {
      react: 'data-appearance',
      html: 'data-appearance',
      detail:
        'Choose segmented (default), underline or pills. Each style supports horizontal and vertical tab lists.',
    },
    {
      react: 'data-size',
      html: 'data-size',
      detail: 'Choose sm for a compact tab list in toolbars and dense panels.',
    },
    {
      react: 'orientation',
      html: 'aria-orientation on tablist',
      detail:
        'Choose vertical to use Up and Down. Horizontal tabs use Left and Right and follow the reading direction.',
    },
    {
      react: 'value',
      html: 'ui:before-tab-change',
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
      html: 'ui:tab-change',
      detail:
        'Receives the selected value. The bubbling HTML event carries data-value or the tab ID in event.detail.value.',
    },
  ],
  avatar: [
    {
      react: 'shape',
      html: 'data-shape',
      detail: 'Choose circle, rounded or square with either initials, an image or an icon.',
    },
    { react: 'size', html: 'data-size', detail: 'Choose sm, md (default) or lg.' },
    {
      react: 'children',
      html: 'Initials or <img>',
      detail: 'Supply initials or a child image. The image fills the circle and crops to fit.',
    },
    {
      react: 'aria-hidden',
      html: 'aria-hidden',
      detail:
        'When the adjacent text already identifies the person, hide the duplicate avatar from assistive technology.',
    },
    {
      react: 'tone',
      html: 'data-tone',
      detail: 'Choose neutral, ochre, sage or iris to tell people apart.',
    },
    {
      react: '<AvatarGroup>',
      html: 'data-ui="avatar-group"',
      detail:
        'Overlap several avatars. Set --ui-avatar-ring when the group sits on another background.',
    },
  ],
  dialog: [
    {
      react: 'open, onOpenChange(open)',
      html: 'ui:before-open-change',
      detail:
        'Set open to decide yourself. Every request to open or close arrives in onOpenChange, and nothing happens until open changes. In HTML, call preventDefault() on the event to refuse. Read detail.open to tell which it is.',
    },
    {
      react: 'defaultOpen, onOpenChange(open)',
      html: 'ui:open-change',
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
        'Anchor the dialog to an edge of the window. Choose start, end (default) or bottom. Its actions stay in view while the content scrolls.',
    },
    {
      react: 'dismissible',
      html: 'closedby="any | closerequest"',
      detail:
        'A click outside closes the dialog by default. Pass false when it holds unsaved input. Escape and the close button still work.',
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
        'Closes the enclosing dialog. Read the button value from dialog.returnValue in the close event.',
    },
    {
      react: 'closeLabel',
      html: 'aria-label on close button',
      detail:
        'The built-in React dismiss button defaults to “Close dialog”. Escape also dismisses the modal.',
    },
  ],
  checkbox: [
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
      html: 'fieldset[data-ui="checkbox-group"] / label[data-part="option"]',
      detail:
        'Name the group with a legend. Add spans with data-part="label" and optional data-part="description" for each choice.',
    },
    {
      react: 'data-error-required on <CheckboxGroup>',
      html: 'data-error-required on the fieldset',
      detail:
        'What to say when a required choice is missing. The words appear below the group once someone tries to submit.',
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
        'Set this boolean DOM property when some items in a group are selected. Recalculate it after each change to keep the select-all control in sync.',
    },
    {
      react: 'disabled',
      html: 'disabled',
      detail:
        'Keeps the displayed state while preventing changes. Disabled options are skipped when tabbing and excluded from form submission.',
    },
  ],
  progress: [
    {
      react: 'tone',
      html: 'data-tone',
      detail:
        'Choose success, warning, danger or info for the indicator color. The accent color is the default.',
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
      html: '[role="menu"], ui:dropdown-select',
      detail:
        'Render a menu from data instead. Arrow keys, Home, End and typing move between rows. The event arrives after the menu has closed and carries detail.value.',
    },
    {
      react: 'items[].icon, shortcut, tone, separator',
      html: '[data-ui="icon"], kbd[data-part="shortcut"], data-tone="danger", [role="separator"]',
      detail:
        'Add a leading icon or a key hint, mark a destructive action, or draw a line above a row. Bind the keys yourself. Set disabled or href on an item too.',
    },
    {
      react: 'items[].group, kind, checked',
      html: '[role="group"], [role="menuitemcheckbox"], [role="menuitemradio"]',
      detail:
        'Put neighboring rows under a heading. A checkbox row toggles a setting and a radio row is exclusive within its group.',
    },
    {
      react: 'open, defaultOpen, onOpenChange(open)',
      html: 'ui:before-open-change, ui:open-change',
      detail:
        'Control the panel or follow it. In HTML, refuse the first event with preventDefault() and read detail.open. The browser closes popover="auto" on an outside click without asking, so use popover="manual" to refuse that too.',
    },
    {
      react: 'menuLabel',
      html: 'panel.showPopover(), panel.hidePopover()',
      detail:
        'Open the panel from a script with the platform’s own methods. It appears beside the trigger, or where the dropdown sits when it has none. Such a menu takes its name from menuLabel, or aria-label in HTML.',
    },
  ],
  select: [
    {
      react: 'controlSize',
      html: 'data-size',
      detail:
        'Choose sm, md or lg. Use --ui-chevron-inset and --ui-chevron-size to adjust the indicator.',
    },
    {
      react: '<SelectMenu options={…}>',
      html: 'data-ui="select-menu"',
      detail:
        'Wrap a labeled native select to enable a searchable list. Arrow keys highlight a result, Enter selects it and Escape closes the picker.',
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
        'Allows several selections. Supply an array for a React defaultValue or value when enabled.',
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
      react: 'data-search-label, data-clear-label, data-loading-label',
      html: 'data-search-label, data-clear-label, data-loading-label',
      detail:
        'Translate the search field, the word before the label on the clear button, and the loading message.',
    },
    {
      react: '<Select>',
      html: 'select[data-ui="select"]',
      detail:
        'On a desktop, browsers that let a page style the list of a native select, such as Chrome and Edge from version 135, draw it in your theme. Others, and touch devices, open the list of the system. Use the select menu where the list has to look the same everywhere.',
    },
  ],
  card: [
    {
      react: 'layout="panel"',
      html: 'data-layout="panel"',
      detail: 'Use the panel layout to compose sections with shared insets and dividers.',
    },
    {
      react: 'CardHeader, CardBody, CardFooter',
      html: 'data-part="header", "body", "footer"',
      detail:
        'Place these sections directly inside the panel in reading order. All three are optional.',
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
        'Apply a class to customize the surface. Set --ui-card-padding in your CSS to override the inset derived from the global spacing scale.',
    },
  ],
  accordion: [
    {
      react: 'data-indicator-position',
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
        'Opens the matching item initially. With no initial value the sections start collapsed.',
    },
    {
      react: 'exclusive',
      html: 'name on details',
      detail:
        'Defaults to false. To allow one open section, give all items the same name, unique to that group. React derives it from id when you pass one.',
    },
  ],
  field: [
    {
      react: '<FormField label>',
      html: 'data-ui="field", <label for>',
      detail:
        'Put one control or group of choices inside. React connects the label, hint and error to it, and in HTML you write the matching ids yourself. A label cannot point at a group, so name a fieldset with aria-labelledby.',
    },
    {
      react: 'hint, error',
      html: '<small data-part="hint | error" id>',
      detail:
        'Text below the control. An error also marks the control as invalid. In HTML, set aria-describedby and aria-invalid.',
    },
    {
      react: 'required, optional',
      html: 'required, data-part="required | optional"',
      detail:
        'Mark the label, and make the control required. Pass optional a word to replace the English one.',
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
      detail: 'Use stacked for a label above the control or inline to align them on one row.',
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
        'Import these from the core package to report a problem from a script, such as an answer from the server. A broken rule needs none of them: its message appears when the control is left or the form is sent, focus goes to the first problem, and the message clears once it is fixed. A message of your own, like error in React, gives way to a broken rule and returns once that is fixed. Use reportProblems(form) in place of form.reportValidity().',
    },
  ],
  textarea: [
    {
      react: 'resize',
      html: 'data-resize',
      detail:
        'Choose fixed to keep the configured height, or vertical to let the reader resize the field.',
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
  ],
  toast: [
    {
      react: '<ToastTrigger targetId message>',
      html: 'data-toast-target, data-message',
      detail: 'Point a button at a mounted toast region and give it the text to announce.',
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
        'Set the time on screen in milliseconds. The default is 5000 and hover or focus pauses it. Zero keeps the message open.',
    },
    {
      react: '<ToastRegion ref={ref}>',
      html: '[data-ui="toast-region"]',
      detail:
        'Mount the live region before posting messages. In HTML, add role="status" and aria-atomic="true".',
    },
    {
      react: 'notify(ref.current, text, options)',
      html: 'notify(region, text, options)',
      detail:
        'Import notify from core. Up to three messages stack, and the returned function dismisses this one.',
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
        'Options for notify. Add one button with a label and onClick, leave out the close button, or rename it.',
    },
  ],
  table: [
    {
      react: 'density',
      html: 'data-density',
      detail: 'Choose comfortable or compact row padding.',
    },
    {
      react: 'appearance',
      html: 'data-appearance',
      detail:
        'Choose plain, striped or frameless. Frameless has no frame, fill or outer padding, for a table that sits on the page itself.',
    },
    {
      react: 'data-numeric on <th>, <td>',
      html: 'data-numeric on <th>, <td>',
      detail:
        'Align a column of numbers to the end, with digits of equal width. Put it on the header of the column too.',
    },
    {
      react: 'children',
      html: '<thead>, <tbody>, <th>, <td>',
      detail:
        'Use native table elements. Set scope="col" or scope="row" on headers to identify the cells they describe.',
    },
    {
      react: '<caption>',
      html: '<caption>',
      detail: 'A caption inside the table supplies a visible name for the dataset.',
    },
    {
      react: '<TableScroll>',
      html: 'div[data-ui="table-scroll"]',
      detail: 'Wrap a wide table to let it scroll sideways inside its own container.',
    },
    {
      react: 'hover',
      html: 'data-hover="false"',
      detail: 'Rows respond to the pointer by default. Turn it off for a table that is only read.',
    },
    {
      react: '<TableSortHeader direction onSort>',
      html: 'th[aria-sort] > button',
      detail:
        'Show the sort direction in a column header. Reorder the rows yourself when it is pressed.',
    },
    {
      react: '<TableEmpty columns title>',
      html: 'td[data-part="empty"][colspan]',
      detail: 'Explain an empty table in one row that spans its columns.',
    },
    {
      react: 'aria-selected on tr',
      html: 'aria-selected="true" on tr',
      detail: 'Mark a selected row.',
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
      html: '<hr data-ui="separator">',
      detail: 'Marks a thematic break between neighboring sections. Renders a horizontal rule.',
    },
    {
      react: 'className',
      html: 'class',
      detail:
        'Apply a class to adjust spacing or border styling. The default block margin is 1rem.',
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
  ],
  'file-picker': [
    {
      react: 'label, hint',
      html: '<label>, aria-describedby',
      detail:
        'The label names the input. React links the optional hint to the control and adds an asterisk when required.',
    },
    {
      react: 'accept, multiple',
      html: 'accept, multiple',
      detail:
        'Suggest allowed file types with accept. Set multiple to let the user choose more than one file.',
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
  ],
};
