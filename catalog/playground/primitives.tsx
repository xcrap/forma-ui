import {
  Accordion,
  Avatar,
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
  DialogClose,
  Dropdown,
  FilePicker,
  FilterBar,
  FormField,
  Icon,
  Input,
  Progress,
  Select,
  Separator,
  SettingsGroup,
  SettingsRow,
  Stack,
  Switch,
  Table,
  TableScroll,
  Tabs,
  Textarea,
  ToastTrigger,
  ToastRegion,
} from '@forma-ui/react';
import { choice, defineLab, unless } from './model';

const scale = choice('Size', ['Small', 'Regular', 'Large'], 'Regular');
const size = (name: string) => (name === 'Small' ? 'sm' : name === 'Large' ? 'lg' : undefined);
const states = choice('State', ['Ready', 'Invalid', 'Disabled']);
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

export const primitiveLabs = {
  button: defineLab(
    [
      choice('Appearance', ['Primary', 'Secondary', 'Ghost', 'Danger']),
      scale,
      choice('Icon', ['None', 'Leading', 'Trailing']),
      choice('State', ['Ready', 'Disabled']),
    ],
    ([tone, s, icon, state]) => (
      <Button
        variant={unless('Primary', tone) as 'secondary' | 'ghost' | 'danger' | undefined}
        size={size(s)}
        disabled={state === 'Disabled'}
      >
        {icon === 'Leading' && <Icon name="send" />}
        Publish story
        {icon === 'Trailing' && <Icon name="arrow-right" />}
      </Button>
    ),
  ),
  badge: defineLab(
    [
      choice('Color', ['Neutral', 'Success', 'Warning', 'Danger', 'Info'], 'Success'),
      choice('Appearance', ['Soft', 'Outline', 'Solid']),
      choice('Marker', ['Dot', 'Icon', 'None']),
      scale,
    ],
    ([tone, appearance, marker, s]) => (
      <Badge
        variant={unless('Neutral', tone) as 'success' | 'warning' | 'danger' | 'info' | undefined}
        appearance={unless('Soft', appearance)}
        dot={marker === 'Dot'}
        size={size(s)}
      >
        {marker === 'Icon' && <Icon name="check" size="sm" />}
        {
          (
            {
              Neutral: 'Draft',
              Success: 'Published',
              Warning: 'In review',
              Danger: 'Blocked',
              Info: 'Scheduled',
            } as Record<string, string>
          )[tone]
        }
      </Badge>
    ),
  ),
  checkbox: defineLab(
    [
      choice('Layout', ['List', 'Cards', 'Pills']),
      choice('Description', ['Shown', 'Hidden']),
      choice('State', ['Enabled', 'Disabled']),
      choice('Starting selection', ['Email', 'All', 'None']),
    ],
    ([layout, description, state, start]) => (
      <CheckboxGroup layout={unless('List', layout)} disabled={state === 'Disabled'}>
        <legend>Delivery channels</legend>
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
      choice('Alignment', ['Trailing', 'Leading']),
      choice('Description', ['Shown', 'Hidden']),
      choice('State', ['Enabled', 'Disabled']),
      choice('Initial state', ['Mixed', 'On', 'Off']),
    ],
    ([s, alignment, description, state, start]) => (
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
              controlSize={size(s)}
              defaultChecked={start === 'On' || (start === 'Mixed' && item.on)}
              disabled={state === 'Disabled' || undefined}
            />
          </SettingsRow>
        ))}
      </SettingsGroup>
    ),
  ),
  input: defineLab(
    [choice('Type', ['Text', 'Email', 'Search']), scale, states],
    ([type, s, state]) => (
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
          controlSize={size(s)}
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
      choice('Size', ['Regular', 'Small']),
      choice('Orientation', ['Horizontal', 'Vertical']),
      choice('Icons', ['Hidden', 'Shown']),
      choice('Selected tab', ['Audience', 'Access', 'History']),
    ],
    ([appearance, s, orientation, icons, selected]) => (
      <Tabs
        id="article"
        label="Issue settings"
        defaultValue={unless('Audience', selected)}
        data-appearance={unless('Segmented', appearance)}
        data-size={s === 'Small' ? 'sm' : undefined}
        orientation={unless('Horizontal', orientation) as 'vertical' | undefined}
        items={messages.map(({ value, label, icon, content }) => ({
          value,
          label:
            icons === 'Shown' ? (
              <>
                <Icon name={icon} />
                {label}
              </>
            ) : (
              label
            ),
          content,
        }))}
      />
    ),
  ),
  avatar: defineLab(
    [
      scale,
      choice('Shape', ['Circle', 'Rounded', 'Square']),
      choice('Content', ['Initials', 'Photo', 'Icon']),
    ],
    ([s, shape, content]) => (
      <Avatar
        size={size(s)}
        shape={unless('Circle', shape)}
        role="img"
        aria-label={content === 'Photo' ? 'Letterpress studio' : 'Marta Rocha'}
      >
        {content === 'Photo' ? (
          <img src="/examples/html/art/type.webp" alt="" loading="lazy" />
        ) : content === 'Icon' ? (
          <Icon name="user" />
        ) : (
          'MR'
        )}
      </Avatar>
    ),
  ),
  dialog: defineLab(
    [
      choice('Placement', ['Center', 'Side sheet', 'Bottom sheet']),
      choice('Intent', ['Review', 'Destructive']),
    ],
    ([position, intent]) => (
      <Dialog
        id="issue-dialog"
        layout={position === 'Center' ? undefined : 'sheet'}
        side={position === 'Bottom sheet' ? 'bottom' : undefined}
        title={intent === 'Review' ? 'Review the issue' : 'Archive this issue?'}
        trigger={intent === 'Review' ? 'Review issue' : 'Archive issue'}
        triggerProps={{ variant: intent === 'Review' ? 'secondary' : 'danger' }}
      >
        <p>
          {intent === 'Review'
            ? 'Check the cover and credits before sharing.'
            : 'Archived issues are removed from the active list.'}
        </p>
        <Cluster align="end">
          <DialogClose variant="secondary">Cancel</DialogClose>
          <DialogClose value="confirm" variant={intent === 'Review' ? undefined : 'danger'}>
            {intent === 'Review' ? 'Confirm review' : 'Archive'}
          </DialogClose>
        </Cluster>
      </Dialog>
    ),
  ),
  dropdown: defineLab(
    [
      choice('Trigger', ['Text', 'With icon', 'Icon only']),
      choice('Contents', ['Navigation', 'Statuses', 'Menu items']),
      choice('Button', ['Secondary', 'Primary', 'Ghost']),
    ],
    ([trigger, items, tone]) => (
      <Dropdown
        id="issue-menu"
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
            : undefined
        }
      >
        {items === 'Navigation' ? (
          <>
            <a href="/#/composer">Write a note</a>
            <a href="/#/editor">Open editor</a>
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
      choice('Color', ['Accent', 'Success', 'Warning']),
    ],
    ([amount, tone]) => (
      <FormField
        id="issue-progress"
        label={'Issue preparation' + (amount !== 'Indeterminate' ? ' · ' + amount : '')}
      >
        <Progress
          max={100}
          value={amount === 'Indeterminate' ? undefined : parseInt(amount)}
          tone={unless('Accent', tone)}
        />
      </FormField>
    ),
  ),
  select: defineLab(
    [
      scale,
      choice('Grouping', ['Grouped', 'Flat']),
      choice('Initial choice', ['Placeholder', 'Dispatches']),
      states,
    ],
    ([s, grouped, start, state]) => {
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
            controlSize={size(s)}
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
    [choice('Layout', ['Standard', 'With cover']), choice('Footer', ['Action', 'Status', 'None'])],
    ([layout, footer]) => (
      <Card layout="panel">
        {layout === 'With cover' && (
          <img
            data-part="cover"
            src="/examples/html/art/harbour.webp"
            alt="Boats in the harbor"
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
      choice('Indicator', ['Trailing', 'Leading']),
    ],
    ([opening, initial, indicator]) => (
      <Accordion
        id="issue-help"
        exclusive={opening === 'Exclusive'}
        data-indicator-position={unless('Trailing', indicator)}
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
      choice('Requirement', ['Not marked', 'Required', 'Optional']),
    ],
    ([layout, kind, required]) => (
      <FormField
        id="credit-field"
        label="Photo credit"
        layout={unless('Stacked', layout)}
        hint={kind === 'Hint' ? 'Shown below the photograph.' : undefined}
        error={kind === 'Error' ? 'Add the photographer’s name.' : undefined}
        required={required === 'Required' || undefined}
        optional={required === 'Optional' || undefined}
      >
        <Input name="credit" placeholder="Photographer’s name" />
      </FormField>
    ),
  ),
  textarea: defineLab(
    [
      choice('Height', ['Short', 'Medium', 'Tall']),
      choice('Behavior', ['Editable', 'Read only', 'Disabled']),
      choice('Resize', ['Vertical', 'Fixed']),
    ],
    ([height, state, resize]) => (
      <FormField id="fieldnotes" label="Field notes">
        <Textarea
          name="notes"
          rows={height === 'Tall' ? 7 : height === 'Medium' ? 4 : 2}
          resize={unless('Vertical', resize)}
          readOnly={state === 'Read only'}
          disabled={state === 'Disabled'}
          defaultValue="The afternoon ferry brought the first visitors to the harbor."
        />
      </FormField>
    ),
  ),
  toast: defineLab(
    [
      choice('Tone', ['Neutral', 'Success', 'Warning', 'Danger', 'Info']),
      choice('Description', ['Hidden', 'Visible']),
    ],
    ([tone, description]) => (
      <Stack>
        <ToastTrigger
          targetId="issue-feedback"
          tone={unless('Neutral', tone)}
          message={notices[tone][0]}
          description={description === 'Visible' ? notices[tone][1] : undefined}
        >
          Show notification
        </ToastTrigger>
        <ToastRegion id="issue-feedback" />
      </Stack>
    ),
  ),
  table: defineLab(
    [
      choice('Density', ['Comfortable', 'Compact']),
      choice('Rows', ['Plain', 'Striped']),
      choice('Caption', ['Visible', 'Hidden']),
    ],
    ([density, style, caption]) => (
      <TableScroll>
        <Table
          aria-label="Print inventory"
          density={unless('Comfortable', density)}
          appearance={unless('Plain', style)}
        >
          {caption === 'Visible' && <caption>Print inventory</caption>}
          <thead>
            <tr>
              <th scope="col">Edition</th>
              <th scope="col" data-numeric="">
                Copies
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Atlantic</th>
              <td data-numeric="">240</td>
            </tr>
            <tr>
              <th scope="row">Highlands</th>
              <td data-numeric="">185</td>
            </tr>
            <tr>
              <th scope="row">Harbor</th>
              <td data-numeric="">310</td>
            </tr>
          </tbody>
        </Table>
      </TableScroll>
    ),
  ),
  separator: defineLab(
    [choice('Direction', ['Horizontal', 'Vertical']), choice('Stroke', ['Solid', 'Dashed'])],
    ([dir, stroke]) =>
      dir === 'Vertical' ? (
        <Cluster>
          <span>Edition</span>
          <Separator orientation="vertical" stroke={unless('Solid', stroke)} />
          <span>Volume 04</span>
        </Cluster>
      ) : (
        <Stack>
          <strong>Edition notes</strong>
          <Separator stroke={unless('Solid', stroke)} />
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
          <Select name="status" aria-label="Publication status">
            <option value="">All statuses</option>
            <option value="draft">Drafts</option>
            <option value="published">Published</option>
          </Select>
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
    ],
    ([type, count, required]) => (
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
      />
    ),
  ),
};
