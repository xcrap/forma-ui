import {
  Accordion,
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardTitle,
  Checkbox,
  CheckboxGroup,
  CheckboxOption,
  Cluster,
  Description,
  Dialog,
  DialogBody,
  DialogClose,
  DialogFooter,
  Dropdown,
  FilePicker,
  FilterBar,
  FormField,
  Icon,
  Input,
  Kbd,
  Progress,
  Select,
  SelectMenu,
  Separator,
  SettingsGroup,
  SettingsRow,
  Stack,
  Switch,
  Table,
  TableFrame,
  TableScroll,
  Tabs,
  Textarea,
  ToastTrigger,
  ToastRegion,
  type ButtonAppearance,
  type Tone,
} from 'formafui/react';
import { choice, defineLab, unless } from './model';

const scale = choice('Size', ['Small', 'Regular', 'Large'], 'Regular');
const size = (name: string) => (name === 'Small' ? 'sm' : name === 'Large' ? 'lg' : undefined);
const states = choice('State', ['Ready', 'Invalid', 'Disabled']);
const fieldLook = choice('Appearance', ['Outline', 'Soft', 'Underline', 'Ghost']);
type FieldLook = 'soft' | 'underline' | 'ghost';
const tones = choice('Tone', ['Neutral', 'Accent', 'Info', 'Success', 'Warning', 'Danger']);
/** For what is on or chosen. The accent is what it has without a tone. */
const choiceTones = choice('Tone', ['Neutral', 'Info', 'Success', 'Warning', 'Danger']);
const sections = ['Field notes', 'Dispatches', 'Culture'];
const messages = [
  {
    value: 'audience',
    label: 'Audience',
    icon: 'users',
    content: 'Visible to everyone in the workspace.',
  },
  {
    value: 'access',
    label: 'Access',
    icon: 'lock',
    content: 'Only invited members can edit this issue.',
  },
  {
    value: 'history',
    label: 'History',
    icon: 'clock',
    content: 'The last revision was saved yesterday.',
  },
] as const;
const notifications = [
  {
    name: 'review',
    title: 'Review requests',
    detail: 'When an editor assigns you a story.',
    on: true,
  },
  {
    name: 'mentions',
    title: 'Mentions',
    detail: 'When someone replies to your notes.',
    on: true,
  },
  { name: 'digest', title: 'Weekly digest', detail: 'A summary each Friday morning.', on: false },
];
const channels = [
  { value: 'email', label: 'Email', detail: 'A digest each morning.' },
  { value: 'push', label: 'Push', detail: 'An alert as it happens.' },
  { value: 'sms', label: 'Text message', detail: 'Urgent requests only.' },
];

const notices: Record<string, readonly [string, string]> = {
  Neutral: ['Cover image uploaded.', 'It replaces the previous cover.'],
  Success: ['Draft saved.', 'Only you can see it until it is published.'],
  Warning: ['Two captions are missing.', 'Add them before the proof is sent.'],
  Danger: ['The proof was not sent.', 'Check your connection and try again.'],
  Info: ['A new edition opens on Monday.', 'Stories filed today go into this issue.'],
};

const places: Record<string, 'top' | 'top-end' | 'bottom' | undefined> = {
  Bottom: 'bottom',
  Top: 'top',
  'Top end': 'top-end',
};
const stories = [
  'Boats before first light',
  'A vineyard on lava',
  'The highlands in a week of fog',
  'Bread for the whole street',
  'Letters from the whaling station',
  'How to read a tide table',
  'The last ferry on Sunday',
  'Hydrangeas along the road',
  'A school with nine pupils',
  'What the volcano left',
  'Cheese from the north coast',
  'The band that plays in June',
  'Walls of black stone',
  'A map drawn by hand',
];

const editions = [
  {
    name: 'Atlantic',
    detail: 'Spring issue',
    tone: 'success',
    status: 'In stock',
    copies: '1,240',
  },
  {
    name: 'Highlands',
    detail: 'Summer issue',
    tone: 'warning',
    status: 'Running low',
    copies: '185',
  },
  { name: 'Harbor', detail: 'Autumn issue', tone: undefined, status: 'At press', copies: '0' },
] as const;

export const primitiveLabs = {
  button: defineLab(
    [
      choice('Appearance', ['Primary', 'Secondary', 'Soft', 'Outline', 'Ghost', 'Frameless']),
      choice('Tone', ['Neutral', 'Info', 'Success', 'Warning', 'Danger']),
      scale,
      choice('Icon', ['None', 'Leading', 'Trailing']),
      choice('End', ['Nothing', 'Count', 'Shortcut']),
      choice('Width', ['Label', 'Full']),
      choice('State', ['Ready', 'Loading', 'Disabled']),
    ],
    ([look, tone, s, icon, end, width, state]) => (
      <Button
        variant={look === 'Secondary' ? 'secondary' : undefined}
        appearance={
          look === 'Primary' || look === 'Secondary'
            ? undefined
            : (look.toLowerCase() as ButtonAppearance)
        }
        tone={unless<Tone>('Neutral', tone)}
        size={size(s)}
        fullWidth={width === 'Full'}
        loading={state === 'Loading'}
        disabled={state === 'Disabled'}
        count={end === 'Count' ? 12 : undefined}
      >
        {icon === 'Leading' && <Icon name="send" />}
        Publish story
        {icon === 'Trailing' && <Icon name="arrow-right" />}
        {end === 'Shortcut' && <Kbd keys={['command', 'enter']} />}
      </Button>
    ),
  ),
  badge: defineLab(
    [
      choice('Tone', ['Neutral', 'Accent', 'Info', 'Success', 'Warning', 'Danger'], 'Success'),
      choice('Appearance', ['Dot and word', 'Soft', 'Outline', 'Solid']),
      choice('Content', ['Word', 'Icon', 'Number']),
      choice('Kind', ['Text', 'Link', 'Link with arrow']),
      scale,
    ],
    ([tone, appearance, content, kind, s]) => (
      <Badge
        tone={unless<Tone>('Neutral', tone)}
        appearance={unless('Dot and word', appearance)}
        dot={appearance === 'Dot and word' && content === 'Word'}
        count={content === 'Number' ? 12 : undefined}
        aria-label={content === 'Number' ? '12 stories' : undefined}
        role={content === 'Number' && kind === 'Text' ? 'img' : undefined}
        href={kind === 'Text' ? undefined : '/examples/html/'}
        indicator={kind === 'Link with arrow' || undefined}
        size={size(s)}
      >
        {content === 'Icon' && <Icon name="check" />}
        {content !== 'Number' &&
          (
            {
              Neutral: 'Draft',
              Accent: 'Featured',
              Info: 'Scheduled',
              Success: 'Published',
              Warning: 'In review',
              Danger: 'Blocked',
            } as Record<string, string>
          )[tone]}
      </Badge>
    ),
  ),
  checkbox: defineLab(
    [
      choice('Layout', ['List', 'Cards', 'Pills']),
      scale,
      choiceTones,
      choice('Description', ['Shown', 'Hidden'], 'Shown', ['Layout', 'Pills']),
      choice('Select all', ['Hidden', 'Shown']),
      choice('State', ['Enabled', 'Disabled']),
      choice('Starting selection', ['Email', 'All', 'None']),
    ],
    ([layout, s, tone, description, all, state, start]) => (
      <CheckboxGroup
        layout={unless('List', layout)}
        size={size(s)}
        tone={unless<Tone>('Neutral', tone)}
        disabled={state === 'Disabled'}
        selectAll={all === 'Shown' ? 'Every channel' : undefined}
        legend="Delivery channels"
      >
        {channels.map((channel) => (
          <CheckboxOption key={channel.value}>
            <Checkbox
              name="channel"
              value={channel.value}
              defaultChecked={start === 'All' || (start === 'Email' && channel.value === 'email')}
            />
            <span data-part="label">{channel.label}</span>
            {description === 'Shown' && layout !== 'Pills' && (
              <small data-part="description">{channel.detail}</small>
            )}
          </CheckboxOption>
        ))}
      </CheckboxGroup>
    ),
  ),
  switch: defineLab(
    [
      scale,
      choice('Inside', ['Nothing', 'Marks', 'Words']),
      choiceTones,
      choice('Alignment', ['Trailing', 'Leading']),
      choice('Description', ['Shown', 'Hidden']),
      choice('State', ['Enabled', 'Disabled']),
      choice('Initial state', ['Mixed', 'On', 'Off']),
    ],
    ([s, inside, tone, alignment, description, state, start]) => (
      <SettingsGroup>
        <legend>Email notifications</legend>
        {notifications.map((item) => (
          <SettingsRow key={item.name} controlPosition={unless('Trailing', alignment)}>
            <span>
              <strong>{item.title}</strong>
              {description === 'Shown' && <small>{item.detail}</small>}
            </span>
            <Switch
              name={item.name}
              size={size(s)}
              tone={unless<Tone>('Neutral', tone)}
              mark={inside === 'Marks' || undefined}
              onLabel={inside === 'Words' ? 'On' : undefined}
              offLabel={inside === 'Words' ? 'Off' : undefined}
              defaultChecked={start === 'On' || (start === 'Mixed' && item.on)}
              disabled={state === 'Disabled' || undefined}
            />
          </SettingsRow>
        ))}
      </SettingsGroup>
    ),
  ),
  input: defineLab(
    [
      choice('Type', ['Text', 'Email', 'Search']),
      fieldLook,
      scale,
      states,
      choice('Clear button', ['Hidden', 'Shown']),
      choice('Copy button', ['Hidden', 'Shown']),
    ],
    ([type, look, s, state, clear, copy]) => (
      <FormField
        id="workbench-input"
        label={
          type === 'Email' ? 'Contact email' : type === 'Search' ? 'Search stories' : 'Display name'
        }
        error={
          state !== 'Invalid'
            ? undefined
            : type === 'Email'
              ? 'Enter the full email address.'
              : type === 'Search'
                ? 'Enter a title or keyword.'
                : 'Enter your name.'
        }
      >
        <Input
          name="entry"
          type={type.toLowerCase()}
          appearance={unless<FieldLook>('Outline', look)}
          size={size(s)}
          clearable={clear === 'Shown' || undefined}
          copyable={copy === 'Shown' || undefined}
          defaultValue={clear === 'Shown' || copy === 'Shown' ? 'Leonor' : undefined}
          disabled={state === 'Disabled'}
          placeholder={
            type === 'Email'
              ? 'name@studio.com'
              : type === 'Search'
                ? 'Title or keyword…'
                : 'Leonor Melo'
          }
        />
      </FormField>
    ),
  ),
  tabs: defineLab(
    [
      choice('Appearance', ['Segmented', 'Underline', 'Pills']),
      scale,
      choice('Orientation', ['Horizontal', 'Vertical']),
      choice('Extras', ['None', 'Icons', 'Counts', 'Close buttons']),
      choice('Width', ['Hug', 'Full']),
      choice('Selected tab', ['Audience', 'Access', 'History']),
    ],
    ([appearance, s, orientation, extras, width, selected]) => (
      <Tabs
        id="article"
        label="Issue settings"
        defaultValue={unless('Audience', selected)}
        appearance={unless('Segmented', appearance)}
        size={size(s)}
        orientation={unless('Horizontal', orientation) as 'vertical' | undefined}
        fullWidth={width === 'Full'}
        items={messages.map(({ value, label, icon, content }, index) => ({
          value,
          label,
          icon: extras === 'Icons' ? <Icon name={icon} /> : undefined,
          count: extras === 'Counts' ? [12, 3, 128][index] : undefined,
          closable: extras === 'Close buttons' ? true : undefined,
          content,
        }))}
      />
    ),
  ),
  avatar: defineLab(
    [
      choice('People', ['One', 'A group']),
      choice('Content', ['Initials', 'Photo', 'Icon']),
      choice('Presence', ['None', 'Online', 'Away', 'Busy', 'Offline']),
      choice('Badge', ['None', 'Count', 'Dot', 'Check mark']),
      choice('Shape', ['Circle', 'Rounded', 'Square']),
      scale,
    ],
    ([people, content, presence, badge, shape, s]) => {
      const corner = {
        Count: <Badge count={3} tone="danger" appearance="solid" placement="corner" />,
        Dot: <Badge dot tone="info" placement="corner" />,
        'Check mark': (
          <Badge tone="success" appearance="solid" placement="corner">
            <Icon name="check" />
          </Badge>
        ),
      }[badge as string];
      const one = (
        <Avatar
          name="Marta Rocha"
          src={content === 'Photo' ? '/examples/html/art/violet.webp' : undefined}
          presence={unless('None', presence)}
          badge={corner}
          shape={unless('Circle', shape)}
          size={size(s)}
        >
          {content === 'Icon' ? <Icon name="user" /> : undefined}
        </Avatar>
      );
      if (people === 'One') return one;
      return (
        <AvatarGroup aria-label="Editors of this issue" size={size(s)} max={3}>
          {one}
          <Avatar name="Rui Melo" shape={unless('Circle', shape)} />
          <Avatar name="Ana Freitas" shape={unless('Circle', shape)} />
          <Avatar name="João Costa" shape={unless('Circle', shape)} />
          <Avatar name="Leonor Melo" shape={unless('Circle', shape)} />
        </AvatarGroup>
      );
    },
  ),
  dialog: defineLab(
    [
      choice('Placement', ['Center', 'Side sheet', 'Bottom sheet', 'Top sheet', 'Full screen']),
      scale,
      choice('Content', ['Short', 'Long']),
      choice('Intent', ['Review', 'Destructive']),
    ],
    ([position, sized, content, intent]) => (
      <Dialog
        id="issue-dialog"
        layout={position === 'Center' ? undefined : position === 'Full screen' ? 'full' : 'sheet'}
        side={position === 'Bottom sheet' ? 'bottom' : position === 'Top sheet' ? 'top' : undefined}
        size={size(sized)}
        title={intent === 'Review' ? 'Review the issue' : 'Archive this issue?'}
        trigger={intent === 'Review' ? 'Review issue' : 'Archive issue'}
        triggerProps={{ variant: intent === 'Review' ? 'secondary' : 'danger' }}
      >
        <DialogBody>
          <p>
            {intent === 'Review'
              ? 'Check the cover and credits before sharing.'
              : 'Archived issues are removed from the active list.'}
          </p>
          {content === 'Long' && (
            <ol>
              {stories.map((story) => (
                <li key={story}>{story}</li>
              ))}
            </ol>
          )}
        </DialogBody>
        <DialogFooter>
          <DialogClose variant="secondary">Cancel</DialogClose>
          <DialogClose value="confirm" variant={intent === 'Review' ? undefined : 'danger'}>
            {intent === 'Review' ? 'Confirm review' : 'Archive'}
          </DialogClose>
        </DialogFooter>
      </Dialog>
    ),
  ),
  dropdown: defineLab(
    [
      choice('Trigger', ['Text', 'With icon', 'Icon only']),
      choice('Contents', ['Navigation', 'Statuses', 'Menu items', 'With values']),
      choice('Button', ['Secondary', 'Primary', 'Ghost']),
      scale,
    ],
    ([trigger, items, tone, s]) => (
      <Dropdown
        id="issue-menu"
        size={size(s)}
        label={
          trigger === 'Text' ? (
            'Issue menu'
          ) : trigger === 'Icon only' ? (
            <Icon name="ellipsis" />
          ) : (
            <>
              <Icon name="layers" /> Issue menu
            </>
          )
        }
        triggerProps={{
          variant: tone.toLowerCase() as 'secondary' | 'primary' | 'ghost',
          ...(trigger === 'Icon only' && {
            'aria-label': 'Issue menu',
            'data-indicator': 'none',
            iconOnly: true,
          }),
        }}
        items={
          items === 'Menu items'
            ? [
                { value: 'edit', label: 'Edit issue', icon: <Icon name="pencil" />, shortcut: 'E' },
                { value: 'copy', label: 'Duplicate', icon: <Icon name="copy" /> },
                {
                  value: 'move',
                  label: 'Move to',
                  icon: <Icon name="folder" />,
                  items: [
                    { value: 'autumn', label: 'Autumn' },
                    { value: 'winter', label: 'Winter' },
                  ],
                },
                { value: 'list', label: 'List', group: 'View', kind: 'radio', checked: true },
                { value: 'grid', label: 'Grid', group: 'View', kind: 'radio' },
                {
                  value: 'delete',
                  label: 'Delete issue',
                  icon: <Icon name="trash-2" />,
                  tone: 'danger',
                  separator: true,
                },
              ]
            : items === 'With values'
              ? [
                  {
                    value: 'all',
                    label: 'All issues',
                    trailing: '48',
                    kind: 'radio',
                    checked: true,
                  },
                  { value: 'drafts', label: 'Drafts', trailing: '6', kind: 'radio' },
                  { value: 'printed', label: 'Printed', trailing: '42', kind: 'radio' },
                ]
              : undefined
        }
      >
        {items === 'Navigation' ? (
          <>
            <a href="/components/composer/">Write a note</a>
            <a href="/components/editor/">Open editor</a>
          </>
        ) : (
          <>
            <a href="/examples/html/?status=draft">Draft issues</a>
            <a href="/examples/html/?status=published">Published issues</a>
          </>
        )}
      </Dropdown>
    ),
  ),
  progress: defineLab(
    [
      choice('Completion', ['25%', '60%', '100%', 'Indeterminate'], '60%'),
      choice('Shape', ['Bar', 'Five steps', 'Ring']),
      scale,
      choice('Color', ['Accent', 'Info', 'Success', 'Warning', 'Danger']),
      choice('Label', ['Visible', 'Hidden']),
    ],
    ([amount, shape, sized, tone, label]) => (
      <Progress
        max={100}
        value={amount === 'Indeterminate' ? undefined : parseInt(amount)}
        layout={shape === 'Ring' ? 'ring' : undefined}
        steps={shape === 'Five steps' ? 5 : undefined}
        size={size(sized)}
        tone={unless('Accent', tone)}
        {...(label === 'Visible'
          ? { label: 'Issue preparation', showValue: true }
          : { 'aria-label': 'Issue preparation' })}
      />
    ),
  ),
  select: defineLab(
    [
      fieldLook,
      scale,
      choice('Grouping', ['Grouped', 'Flat']),
      choice('Initial choice', ['Placeholder', 'Dispatches']),
      states,
      choice('Width', ['Full', 'As its value']),
    ],
    ([look, s, grouped, start, state, width]) => {
      const options = sections.map((section) => (
        <option key={section} value={section}>
          {section}
        </option>
      ));
      return (
        <FormField
          id="section-field"
          label="Publication section"
          error={state === 'Invalid' ? 'Choose a section to continue.' : undefined}
        >
          <Select
            name="section"
            appearance={unless<FieldLook>('Outline', look)}
            size={size(s)}
            fullWidth={width === 'Full' ? undefined : false}
            defaultValue={start === 'Placeholder' ? '' : start}
            disabled={state === 'Disabled'}
          >
            <option value="" disabled>
              Choose a section…
            </option>
            {grouped === 'Grouped' ? (
              <optgroup label="Island Journal">{options}</optgroup>
            ) : (
              options
            )}
          </Select>
        </FormField>
      );
    },
  ),
  card: defineLab(
    [
      choice('Layout', ['Standard', 'With cover', 'Picture beside']),
      choice('Appearance', ['Raised', 'Outline', 'Soft', 'Frameless']),
      scale,
      tones,
      choice('Footer', ['Action', 'Status', 'None']),
    ],
    ([layout, appearance, sized, tone, footer]) => (
      <Card
        layout={layout === 'Picture beside' ? 'media' : 'panel'}
        appearance={unless('Raised', appearance)}
        size={size(sized)}
        tone={unless('Neutral', tone)}
      >
        {layout !== 'Standard' && (
          <img
            data-part="cover"
            src="/examples/html/art/horizon.webp"
            alt="The sea at first light"
            loading="lazy"
          />
        )}
        <CardBody>
          <CardTitle>Harbor notes</CardTitle>
          <Description>A field guide to the working waterfront.</Description>
        </CardBody>
        {footer !== 'None' && (
          <CardFooter>
            {footer === 'Action' ? (
              <a href="/examples/html/">Open journal →</a>
            ) : (
              <Badge variant="success" dot>
                Published
              </Badge>
            )}
          </CardFooter>
        )}
      </Card>
    ),
  ),
  accordion: defineLab(
    [
      choice('Opening', ['Independent', 'Exclusive']),
      choice('Initial panel', ['Closed', 'First', 'Second']),
      choice('Appearance', ['Lines', 'Outline', 'Soft', 'Separate']),
      choice('Indicator', ['Chevron', 'Chevron first', 'Plus', 'None']),
      scale,
    ],
    ([opening, initial, appearance, indicator, sized]) => (
      <Accordion
        id="issue-help"
        exclusive={opening === 'Exclusive'}
        appearance={appearance === 'Lines' ? undefined : appearance === 'Soft' ? 'soft' : 'outline'}
        layout={appearance === 'Separate' ? 'separate' : undefined}
        indicator={indicator === 'Plus' ? 'plus' : indicator === 'None' ? 'none' : undefined}
        indicatorPosition={indicator === 'Chevron first' ? 'leading' : undefined}
        size={size(sized)}
        defaultValue={
          initial === 'Closed' ? undefined : initial === 'First' ? 'delivery' : 'returns'
        }
        items={[
          {
            value: 'delivery',
            title: 'Delivery times',
            content: 'Digital editions arrive as soon as the issue is published.',
          },
          {
            value: 'returns',
            title: 'Back issues',
            content: 'Every edition is available in the archive.',
          },
        ]}
      />
    ),
  ),
  field: defineLab(
    [
      choice('Layout', ['Stacked', 'Inline']),
      choice('Message', ['Hint', 'Error', 'None']),
      scale,
      choice('Count', ['Hidden', 'Shown']),
      choice('Requirement', ['Not marked', 'Required', 'Optional']),
    ],
    ([layout, kind, s, count, required]) => (
      <FormField
        id="credit-field"
        label="Photo credit"
        layout={unless('Stacked', layout)}
        size={size(s)}
        showCount={count === 'Shown' || undefined}
        hint={kind === 'Hint' ? 'Shown below the photograph.' : undefined}
        error={kind === 'Error' ? 'Add the photographer’s name.' : undefined}
        required={required === 'Required' || undefined}
        optional={required === 'Optional' || undefined}
      >
        <Input name="credit" maxLength={60} placeholder="Photographer’s name" />
      </FormField>
    ),
  ),
  textarea: defineLab(
    [
      choice('Height', ['Short', 'Medium', 'Tall']),
      choice('Behavior', ['Editable', 'Read only', 'Disabled']),
      choice('Resize', ['Vertical', 'Fixed', 'Auto']),
      fieldLook,
    ],
    ([height, state, resize, look]) => (
      <FormField id="fieldnotes" label="Field notes">
        <Textarea
          name="notes"
          rows={height === 'Tall' ? 7 : height === 'Medium' ? 4 : 2}
          resize={unless('Vertical', resize)}
          appearance={unless<FieldLook>('Outline', look)}
          readOnly={state === 'Read only'}
          disabled={state === 'Disabled'}
          defaultValue={
            '07:30 First ferry, on time\n08:10 Two crates of lemons\n09:45 Rain from the west\n11:00 The harbor office closes\n12:15 Second ferry, full'
          }
        />
      </FormField>
    ),
  ),
  toast: defineLab(
    [
      choice('Tone', ['Neutral', 'Success', 'Warning', 'Danger', 'Info']),
      choice('Description', ['Hidden', 'Visible']),
      choice('Action', ['None', 'Undo', 'Link']),
      choice('Appearance', ['Outline', 'Solid']),
      choice('Position', ['Bottom end', 'Bottom', 'Top', 'Top end']),
    ],
    ([tone, description, action, appearance, position]) => (
      <Stack>
        <ToastTrigger
          targetId="issue-feedback"
          tone={unless('Neutral', tone)}
          message={notices[tone][0]}
          description={description === 'Visible' ? notices[tone][1] : undefined}
          action={{ None: undefined, Undo: 'Undo', Link: 'View' }[action]}
          actionHref={action === 'Link' ? '/examples/html/' : undefined}
        >
          Show notification
        </ToastTrigger>
        <ToastRegion
          id="issue-feedback"
          appearance={unless('Outline', appearance)}
          position={places[position]}
        />
      </Stack>
    ),
  ),
  table: defineLab(
    [
      choice('Rows', ['Names', 'With checkboxes', 'With a second line']),
      choice('Headers', ['Plain', 'Sort the rows']),
      choice('Appearance', ['Plain', 'Striped', 'Framed']),
      choice('Dividers', ['Rows', 'Grid', 'None']),
      choice('Density', ['Comfortable', 'Compact']),
      scale,
      choice('Title', ['None', 'Title', 'With a button']),
    ],
    ([rows, headers, appearance, dividers, density, s, title]) => {
      const checks = rows === 'With checkboxes';
      return (
        <TableFrame
          appearance="frameless"
          title={title === 'None' ? undefined : 'Print inventory'}
          description={title === 'None' ? undefined : 'Counted on the last day of May'}
          actions={title === 'With a button' ? <Button size="sm">New edition</Button> : undefined}
        >
          <TableScroll>
            <Table
              aria-label={title === 'None' ? 'Print inventory' : undefined}
              appearance={unless('Plain', appearance)}
              dividers={unless('Rows', dividers)}
              density={unless('Comfortable', density)}
              size={size(s)}
              selectable={checks || undefined}
              sortable={headers === 'Sort the rows' || undefined}
            >
              <thead>
                <tr>
                  {checks && (
                    <td>
                      <Checkbox aria-label="All editions" />
                    </td>
                  )}
                  {['Edition', 'Status', 'Copies'].map((name) => (
                    <th key={name} scope="col" data-numeric={name === 'Copies' ? '' : undefined}>
                      {headers === 'Sort the rows' ? <button type="button">{name}</button> : name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {editions.map(({ name, detail, tone, status, copies }) => (
                  <tr key={name}>
                    {checks && (
                      <td>
                        <Checkbox
                          aria-label={name}
                          name="edition"
                          value={name}
                          defaultChecked={name === 'Highlands'}
                        />
                      </td>
                    )}
                    <th scope="row">
                      {name}
                      {rows === 'With a second line' && <small>{detail}</small>}
                    </th>
                    <td>
                      <Badge tone={tone} dot>
                        {status}
                      </Badge>
                    </td>
                    <td data-numeric="">{copies}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableScroll>
        </TableFrame>
      );
    },
  ),
  separator: defineLab(
    [
      choice('Direction', ['Horizontal', 'Vertical']),
      choice('Stroke', ['Solid', 'Dashed']),
      choice('Words', ['None', 'In the middle', 'At the start'], 'None', ['Direction', 'Vertical']),
      tones,
    ],
    ([dir, stroke, words, tone]) =>
      dir === 'Vertical' ? (
        <Cluster>
          <span>Edition</span>
          <Separator
            orientation="vertical"
            stroke={unless('Solid', stroke)}
            tone={unless('Neutral', tone)}
          />
          <span>Volume 04</span>
        </Cluster>
      ) : (
        <Stack>
          <strong>Edition notes</strong>
          <Separator
            stroke={unless('Solid', stroke)}
            align={words === 'At the start' ? 'start' : undefined}
            tone={unless('Neutral', tone)}
          >
            {words === 'None' ? undefined : 'Autumn'}
          </Separator>
          <span>Volume 04 · Atlantic</span>
        </Stack>
      ),
  ),
  'filter-bar': defineLab(
    [
      choice('Filters', ['Search', 'Status', 'Both'], 'Both'),
      choice('Button', ['Primary', 'Secondary']),
    ],
    ([filters, tone]) => (
      <FilterBar action="/examples/html/" aria-label="Find journal stories">
        {filters !== 'Status' && (
          <Input aria-label="Story title" name="q" type="search" placeholder="Search stories…" />
        )}
        {filters !== 'Search' && (
          <SelectMenu
            id="published-as"
            search="never"
            name="status"
            aria-label="Publication status"
            options={[
              { value: '', label: 'All statuses' },
              { value: 'draft', label: 'Drafts' },
              { value: 'published', label: 'Published' },
            ]}
          />
        )}
        <Button type="submit" variant={tone === 'Primary' ? undefined : 'secondary'}>
          Filter stories
        </Button>
      </FilterBar>
    ),
  ),
  'file-picker': defineLab(
    [
      choice('File type', ['Images', 'Documents', 'Any file']),
      choice('Selection', ['Single', 'Multiple']),
      choice('Requirement', ['Optional', 'Required']),
      fieldLook,
      scale,
    ],
    ([type, count, required, look, s]) => (
      <FilePicker
        id="issue-files"
        name="assets"
        label="Attach files"
        hint={
          type === 'Images'
            ? 'Choose a photograph.'
            : type === 'Documents'
              ? 'Choose a PDF document.'
              : 'Choose a local file.'
        }
        accept={
          type === 'Images' ? 'image/*' : type === 'Documents' ? 'application/pdf' : undefined
        }
        multiple={count === 'Multiple'}
        required={required === 'Required'}
        appearance={unless<FieldLook>('Outline', look)}
        size={size(s)}
      />
    ),
  ),
};
