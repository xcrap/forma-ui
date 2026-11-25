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
  Field,
  FilePicker,
  FilterBar,
  Icon,
  Input,
  Progress,
  Select,
  Separator,
  Stack,
  Switch,
  Table,
  Tabs,
  Textarea,
  ToastTrigger,
  ToastRegion,
} from '@forma-ui/react';
import { choice, defineLab } from './model';

const scale = choice('Size', ['Small', 'Regular', 'Large'], 'Regular');
const size = (name: string) => (name === 'Small' ? 'sm' : name === 'Large' ? 'lg' : 'md');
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

export const primitiveLabs = {
  button: defineLab(
    [
      choice('Appearance', ['Primary', 'Secondary', 'Ghost', 'Danger']),
      scale,
      choice('Icon', ['Trailing', 'Leading', 'None']),
      choice('State', ['Ready', 'Disabled']),
    ],
    ([tone, s, icon, state]) => (
      <Dialog
        title="Issue details"
        trigger={
          <>
            {icon === 'Leading' && <Icon name="file-text" />}View issue
            {icon === 'Trailing' && <Icon name="arrow-right" />}
          </>
        }
        triggerProps={{
          variant: tone.toLowerCase() as 'primary' | 'secondary' | 'ghost' | 'danger',
          size: size(s),
          disabled: state === 'Disabled',
        }}
      >
        <p>The Atlantic edition is ready for review.</p>
        <DialogClose>Done</DialogClose>
      </Dialog>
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
        variant={tone.toLowerCase() as 'neutral' | 'success' | 'warning' | 'danger' | 'info'}
        data-appearance={appearance.toLowerCase()}
        data-dot={marker === 'Dot' ? '' : undefined}
        data-size={size(s)}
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
      <CheckboxGroup data-layout={layout.toLowerCase()} disabled={state === 'Disabled'}>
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
      <fieldset data-ui="settings-group">
        <legend>Email notifications</legend>
        {notifications.map((item) => (
          <label key={item.name} data-ui="settings-row" data-position={alignment.toLowerCase()}>
            <span>
              <strong>{item.title}</strong>
              {description === 'Shown' && <small>{item.detail}</small>}
            </span>
            <Switch
              name={item.name}
              data-size={size(s)}
              defaultChecked={start === 'On' || (start === 'Mixed' && item.on)}
              disabled={state === 'Disabled' || undefined}
            />
          </label>
        ))}
      </fieldset>
    ),
  ),
  input: defineLab(
    [choice('Type', ['Text', 'Email', 'Search']), scale, states],
    ([type, s, state]) => (
      <Field>
        <label htmlFor="workbench-input">
          {type === 'Email'
            ? 'Contact email'
            : type === 'Search'
              ? 'Search stories'
              : 'Display name'}
        </label>
        <Input
          id="workbench-input"
          name="entry"
          type={type.toLowerCase()}
          data-size={size(s)}
          disabled={state === 'Disabled'}
          aria-invalid={state === 'Invalid' || undefined}
          aria-describedby={state === 'Invalid' ? 'input-help' : undefined}
          placeholder={
            type === 'Email'
              ? 'name@studio.com'
              : type === 'Search'
                ? 'Title or keyword…'
                : 'Alex Morgan'
          }
        />
        {state === 'Invalid' && (
          <small id="input-help" data-part="error">
            Enter a valid value.
          </small>
        )}
      </Field>
    ),
  ),
  tabs: defineLab(
    [
      choice('Appearance', ['Underline', 'Segmented', 'Pills']),
      choice('Size', ['Regular', 'Small']),
      choice('Orientation', ['Horizontal', 'Vertical']),
      choice('Icons', ['Hidden', 'Shown']),
      choice('Selected tab', ['Audience', 'Access', 'History']),
    ],
    ([appearance, s, orientation, icons, selected]) => (
      <Tabs
        label="Issue settings"
        defaultValue={selected.toLowerCase()}
        data-appearance={appearance.toLowerCase()}
        data-size={s === 'Small' ? 'sm' : undefined}
        orientation={orientation === 'Vertical' ? 'vertical' : 'horizontal'}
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
        data-shape={shape.toLowerCase()}
        role="img"
        aria-label={content === 'Photo' ? 'Pico vineyard' : 'Mara Rocha'}
      >
        {content === 'Photo' ? (
          <img src="/examples/html/art/vineyard.webp" alt="" />
        ) : content === 'Icon' ? (
          <Icon name="user" />
        ) : (
          'MR'
        )}
      </Avatar>
    ),
  ),
  dialog: defineLab(
    [choice('Placement', ['Center', 'Side sheet']), choice('Intent', ['Review', 'Destructive'])],
    ([position, intent]) => (
      <Dialog
        data-layout={position === 'Side sheet' ? 'sheet' : undefined}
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
          <DialogClose value="confirm" variant={intent === 'Review' ? 'primary' : 'danger'}>
            {intent === 'Review' ? 'Confirm review' : 'Archive'}
          </DialogClose>
        </Cluster>
      </Dialog>
    ),
  ),
  dropdown: defineLab(
    [
      choice('Trigger', ['Text', 'With icon']),
      choice('Contents', ['Navigation', 'Statuses']),
      choice('Button', ['Secondary', 'Primary', 'Ghost']),
    ],
    ([trigger, items, tone]) => (
      <Dropdown
        label={
          trigger === 'Text' ? (
            'Issue menu'
          ) : (
            <>
              <Icon name="layers" /> Issue menu
            </>
          )
        }
        triggerProps={{ variant: tone.toLowerCase() as 'secondary' | 'primary' | 'ghost' }}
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
      <Field>
        <label htmlFor="issue-progress">
          Issue preparation{amount !== 'Indeterminate' ? ' · ' + amount : ''}
        </label>
        <Progress
          id="issue-progress"
          max={100}
          value={amount === 'Indeterminate' ? undefined : parseInt(amount)}
          data-tone={tone.toLowerCase()}
        />
      </Field>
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
        <Field>
          <label htmlFor="section-field">Publication section</label>
          <Select
            id="section-field"
            name="section"
            aria-describedby={state === 'Invalid' ? 'section-field-error' : undefined}
            data-size={size(s)}
            defaultValue={start === 'Placeholder' ? '' : start}
            disabled={state === 'Disabled'}
            aria-invalid={state === 'Invalid' || undefined}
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
          {state === 'Invalid' && (
            <small id="section-field-error" data-part="error">
              Choose a section to continue.
            </small>
          )}
        </Field>
      );
    },
  ),
  card: defineLab(
    [choice('Layout', ['Standard', 'With cover']), choice('Footer', ['Action', 'Status', 'None'])],
    ([layout, footer]) => (
      <Card data-layout="panel">
        {layout === 'With cover' && (
          <img data-part="cover" src="/examples/html/art/harbour.webp" alt="Boats in the harbour" />
        )}
        <CardBody>
          <CardTitle>Harbour notes</CardTitle>
          <Description>A field guide to the working waterfront.</Description>
        </CardBody>
        {footer !== 'None' && (
          <CardFooter>
            {footer === 'Action' ? (
              <a href="/examples/html/">Open journal →</a>
            ) : (
              <Badge variant="success" data-dot="">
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
        exclusive={opening === 'Exclusive'}
        data-indicator-position={indicator.toLowerCase()}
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
      choice('Requirement', ['Optional', 'Required']),
    ],
    ([layout, kind, required]) => (
      <Field data-layout={layout.toLowerCase()}>
        <label htmlFor="credit-field">Photo credit{required === 'Required' ? ' *' : ''}</label>
        <Input
          id="credit-field"
          name="credit"
          placeholder="Photographer’s name"
          required={required === 'Required'}
          aria-invalid={kind === 'Error' || undefined}
          aria-describedby={kind === 'None' ? undefined : 'credit-message'}
        />
        {kind !== 'None' && (
          <small id="credit-message" data-part={kind === 'Hint' ? 'hint' : 'error'}>
            {kind === 'Hint' ? 'Shown below the photograph.' : 'Add the photographer’s name.'}
          </small>
        )}
      </Field>
    ),
  ),
  textarea: defineLab(
    [
      choice('Height', ['Short', 'Medium', 'Tall']),
      choice('Behavior', ['Editable', 'Read only', 'Disabled']),
      choice('Resize', ['Vertical', 'Fixed']),
    ],
    ([height, state, resize]) => (
      <Field>
        <label htmlFor="fieldnotes">Field notes</label>
        <Textarea
          id="fieldnotes"
          name="notes"
          rows={height === 'Tall' ? 7 : height === 'Medium' ? 4 : 2}
          data-resize={resize.toLowerCase()}
          readOnly={state === 'Read only'}
          disabled={state === 'Disabled'}
          defaultValue="The afternoon ferry brought the first visitors to the harbour."
        />
      </Field>
    ),
  ),
  toast: defineLab(
    [choice('Tone', ['Neutral', 'Success', 'Warning']), choice('Message', ['Saved', 'Uploaded'])],
    ([tone, message]) => (
      <Stack>
        <ToastTrigger
          targetId="issue-feedback"
          tone={tone.toLowerCase() as 'neutral' | 'success' | 'warning'}
          message={message === 'Saved' ? 'Draft saved to this device.' : 'Cover image uploaded.'}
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
      <div data-ui="table-scroll">
        <Table
          aria-label="Print inventory"
          data-density={density.toLowerCase()}
          data-appearance={style.toLowerCase()}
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
              <th scope="row">Harbour</th>
              <td data-numeric="">310</td>
            </tr>
          </tbody>
        </Table>
      </div>
    ),
  ),
  separator: defineLab(
    [choice('Direction', ['Horizontal', 'Vertical']), choice('Stroke', ['Solid', 'Dashed'])],
    ([dir, stroke]) =>
      dir === 'Vertical' ? (
        <Cluster>
          <span>Edition</span>
          <Separator aria-orientation="vertical" data-stroke={stroke.toLowerCase()} />
          <span>Volume 04</span>
        </Cluster>
      ) : (
        <Stack>
          <strong>Edition notes</strong>
          <Separator data-stroke={stroke.toLowerCase()} />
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
        <Button type="submit" variant={tone === 'Primary' ? 'primary' : 'secondary'}>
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
