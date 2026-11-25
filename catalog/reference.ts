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
  ],
  badge: [
    {
      react: 'data-size',
      html: 'data-size',
      detail: 'Choose sm, md or lg. A dot or child icon can accompany the label.',
    },
    {
      react: 'data-dot',
      html: 'data-dot',
      detail: 'Add a small marker that inherits the semantic color.',
    },
    {
      react: 'data-appearance',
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
      react: 'data-size',
      html: 'data-size',
      detail: 'Choose sm, md (default) or lg. The track, thumb and travel scale together.',
    },
    {
      react: 'data-position on label',
      html: 'data-position on [data-ui="settings-row"]',
      detail:
        'Set leading or trailing to place the switch before or after its label and description.',
    },
    {
      react: '<fieldset data-ui="settings-group">',
      html: 'fieldset[data-ui="settings-group"]',
      detail:
        'Group related rows under a legend. Rows are separated by a hairline and accept a switch, checkbox or select.',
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
      react: 'data-size',
      html: 'data-size',
      detail: 'Choose sm, md or lg. Sizes follow the global control height.',
    },
    {
      react: 'aria-invalid',
      html: 'aria-invalid, aria-describedby',
      detail: 'Mark an invalid value and connect the visible error message to the input.',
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
      react: 'data-shape',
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
  ],
  dialog: [
    {
      react: 'data-layout',
      html: 'data-layout="sheet"',
      detail:
        'Anchor the dialog to the end of the viewport as a side sheet. The same close button and Escape behavior apply.',
    },
    {
      react: 'trigger, triggerProps',
      html: 'data-dialog-open',
      detail:
        'Give the trigger a label. Its HTML attribute points to the dialog ID. React accepts button options through triggerProps.',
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
      react: 'data-layout',
      html: 'data-layout',
      detail:
        'Choose list, cards or pills. A selected card or pill tints its border and background, and a pill shows a tick in place of the box.',
    },
    {
      react: '<CheckboxGroup data-variant="inline">',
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
      react: 'data-tone',
      html: 'data-tone',
      detail: 'Choose accent, success or warning for the indicator color.',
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
        'The trigger names the dropdown and points to the panel ID. React accepts button options through triggerProps.',
    },
    {
      react: 'children',
      html: '[data-part="panel"][popover]',
      detail:
        'Place links or buttons in the panel. Tab moves between these controls and choosing an action closes the panel.',
    },
  ],
  select: [
    {
      react: 'data-size',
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
  ],
  card: [
    {
      react: '<Card data-layout="panel">',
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
        'Defaults to false. To allow one open section, give all items the same name, unique to that group.',
    },
  ],
  field: [
    {
      react: 'data-layout',
      html: 'data-layout',
      detail: 'Use stacked for a label above the control or inline to align them on one row.',
    },
    {
      react: 'children',
      html: 'Direct child elements',
      detail: 'Compose a label, a form control and optional helper text inside the field.',
    },
    {
      react: 'htmlFor, id',
      html: 'for, id',
      detail:
        'Connect the label to the control with a matching ID. Generate a unique ID for repeated fields.',
    },
    {
      react: 'data-part',
      html: 'data-part="hint" or "error"',
      detail:
        'Styles supporting text. Give it an ID and point the control’s aria-describedby to that ID.',
    },
  ],
  textarea: [
    {
      react: 'data-resize',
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
      react: '<ToastTrigger targetId message tone>',
      html: 'data-toast-target, data-message, data-tone',
      detail:
        'Point the trigger at a mounted toast region. Neutral, success and warning control the message appearance.',
    },
    {
      react: '<ToastRegion ref={ref}>',
      html: '[data-ui="toast-region"]',
      detail:
        'Mount the live region before posting notices. Give the HTML element role="status" and aria-atomic="true".',
    },
    {
      react: 'notify(ref.current, text)',
      html: 'notify(region, text)',
      detail:
        'Import notify from core and pass the mounted element. Each new text message replaces the previous one in that region.',
    },
    {
      react: '{ duration }',
      html: '{ duration }',
      detail:
        'The third argument sets the duration in milliseconds. The default is 5000. Pass 0 for a persistent notice, then call the returned dismiss function.',
    },
  ],
  table: [
    {
      react: 'data-density',
      html: 'data-density',
      detail: 'Choose comfortable or compact row padding.',
    },
    {
      react: 'data-appearance',
      html: 'data-appearance',
      detail: 'Choose plain or striped rows. Numeric cells can use data-numeric for alignment.',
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
      react: 'data-ui="table-scroll"',
      html: 'data-ui="table-scroll"',
      detail:
        'Wrap a wide table in a div with this attribute to allow horizontal scrolling within its container.',
    },
  ],
  separator: [
    {
      react: 'data-stroke',
      html: 'data-stroke',
      detail: 'Choose solid or dashed. Both styles work horizontally and vertically.',
    },
    {
      react: 'aria-orientation',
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
        'Read the selected files from the input’s files property. The enhanced list shows filenames and sizes and clears on form reset.',
    },
    {
      react: 'name',
      html: 'name',
      detail:
        'Sets the file field’s submission name. Use a POST form with multipart/form-data when sending files to a server.',
    },
  ],
};
