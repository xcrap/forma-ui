import {
  Avatar,
  Badge,
  Button,
  Carousel,
  Chart,
  Checkbox,
  CommandPalette,
  Composer,
  ContextMenu,
  Dropdown,
  Editor,
  EmptyState,
  Gallery,
  Icon,
  Kanban,
  Popover,
  SourceMark,
  Stack,
  Tooltip,
  WeekPlanner,
  WorkSteps,
  type OverlayPosition,
  type WorkState,
  type WorkStep,
} from 'formafui/react';
import { choice, defineLab, unless } from './model';
import { addressOf } from '../addresses';

const positions = ['Top', 'Right', 'Bottom', 'Left'];
const position = (value: string) => value.toLowerCase() as OverlayPosition;
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : undefined);
const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const work: Record<string, [state: WorkState, line: string | undefined, last: WorkStep]> = {
  'At work': [
    'working',
    undefined,
    { id: 'bank', label: 'Looking in the bank account', state: 'working' },
  ],
  Asks: [
    'waiting',
    undefined,
    { id: 'bank', label: 'Look in the bank account?', state: 'waiting' },
  ],
  Done: [
    'done',
    'Worked for 12 seconds',
    { id: 'bank', label: 'Looked in the bank account', detail: '2 payments', state: 'done' },
  ],
  Stopped: [
    'stopped',
    'Stopped after 9 seconds',
    { id: 'bank', label: 'Looking in the bank account', state: 'stopped' },
  ],
  Failed: [
    'failed',
    undefined,
    { id: 'bank', label: 'Look in the bank account', detail: 'No answer', state: 'failed' },
  ],
};
const stages = [
  { id: 'desk', title: 'At the desk' },
  { id: 'press', title: 'At press' },
];

const photos = [
  ['sunset', 'Sunset on Pico', 'From the ferry to Horta', 'Live', 'success', 1120, 747],
  ['dusk', 'Dusk over Flores', 'From the lighthouse road', 'Draft', 'neutral', 560, 747],
  ['horizon', 'Two islands away', 'São Jorge on the left', 'In review', 'warning', 1120, 560],
  ['violet', 'After the last boat', 'Madalena, blue hour', 'Live', 'success', 747, 747],
  ['dawn', 'The sea at first light', 'Lajes, half past six', 'Live', 'success', 1120, 747],
  ['night', 'Night over the channel', 'Eight minutes, no wind', 'Draft', 'neutral', 1120, 630],
] as const;

export const richLabs = {
  carousel: defineLab(
    [
      choice('Layout', ['Full slide', 'Peek ahead', 'Two in view']),
      choice('Navigation', ['Step controls', 'Numbers', 'Dots', 'Thumbnails']),
      choice('Buttons', ['Above', 'On the slides']),
    ],
    ([layout, navigation, buttons]) => (
      <Carousel
        label="Island contact sheet"
        layout={layout === 'Peek ahead' ? 'peek' : undefined}
        perView={layout === 'Two in view' ? 2 : undefined}
        controls={buttons === 'Above' ? undefined : 'over'}
        indicators={
          navigation === 'Numbers'
            ? true
            : navigation === 'Dots'
              ? 'dots'
              : navigation === 'Thumbnails'
                ? 'thumbnails'
                : undefined
        }
        slides={[
          ['sunset', 'Sunset on Pico'],
          ['horizon', 'The sea at first light'],
          ['dusk', 'Dusk over Flores'],
        ].map(([id, title]) => ({
          id,
          label: title,
          thumbnail: <img src={'/examples/html/art/' + id + '.webp'} alt="" />,
          content: (
            <figure data-part="photograph">
              <img
                src={'/examples/html/art/' + id + '.webp'}
                alt={title}
                width={480}
                height={260}
                loading="lazy"
              />
              <figcaption>{title}</figcaption>
            </figure>
          ),
        }))}
      />
    ),
  ),
  chart: defineLab(
    [
      choice('Mark', ['Bars', 'Line', 'Area', 'Donut', 'Thin donut', 'Thin donut in ink']),
      choice('Series', ['Print', 'Print and digital', 'Stacked']),
      choice('Direction', ['Upright', 'Lying']),
      choice('Values', ['Auto', 'All']),
      choice('Target', ['None', '60 copies']),
      choice('Density', ['Default', 'Compact']),
      choice('Table', ['Visible', 'On focus']),
      choice('Reading', ['Pointer', 'Pointer and keys']),
      scale,
    ],
    ([mark, series, direction, values, target, density, table, reading, size]) => (
      <Chart
        title="Edition circulation"
        description="Thousands of copies"
        labelHeading="Issue"
        valueHeading="Print"
        variant={
          mark === 'Bars'
            ? undefined
            : mark.startsWith('Thin')
              ? 'donut'
              : (mark.toLowerCase() as 'line' | 'area' | 'donut')
        }
        thickness={mark.startsWith('Thin') ? 'thin' : undefined}
        ink={mark === 'Thin donut in ink' || undefined}
        stacked={series === 'Stacked' || undefined}
        orientation={direction === 'Lying' ? 'horizontal' : undefined}
        values={unless('Auto', values)}
        target={target === 'None' ? undefined : { label: 'Goal', value: 60 }}
        density={density === 'Compact' ? 'compact' : undefined}
        table={table === 'On focus' ? 'focus' : undefined}
        focusable={reading === 'Pointer and keys' || undefined}
        size={sizes(size)}
        series={series === 'Print' ? undefined : ['Print', 'Digital']}
        data={[
          ['Spring', 42, 21],
          ['Summer', 58, 39],
          ['Autumn', 51, 66],
          ['Winter', 72, 49],
        ].map(([label, print, digital]) =>
          series === 'Print'
            ? { label: String(label), value: Number(print) }
            : { label: String(label), values: [Number(print), Number(digital)] },
        )}
      />
    ),
  ),
  command: defineLab(
    [
      choice('Presentation', ['Inline', 'Dialog']),
      choice('Results', ['Compact', 'Grouped details']),
      choice('Before the name', ['Nothing', 'Icon', 'Avatar', 'Dot']),
      choice('Size', ['Small', 'Medium', 'Large'], 'Medium'),
    ],
    ([presentation, results, leading, size]) => (
      <CommandPalette
        id="find-a-reference"
        trigger="Find a reference"
        label="Find a reference"
        inline={presentation === 'Inline'}
        size={sizes(size)}
        placeholder="Search the reference…"
        items={[
          ['composer', 'Composer', 'Writing', 'Compose a message'],
          ['editor', 'Rich text editor', 'Writing', 'Edit structured documents'],
          ['chart', 'Chart', 'Reporting', 'Plot an edition’s circulation'],
        ].map(([id, label, group, description]) => ({
          value: id,
          label,
          href: addressOf(id),
          group: results === 'Grouped details' ? group : undefined,
          description: results === 'Grouped details' ? description : undefined,
          icon: {
            Icon: <Icon name="file-text" />,
            Avatar: <Avatar name={label} />,
            Dot: <Badge dot tone={group === 'Writing' ? 'info' : 'success'} />,
          }[leading],
        }))}
      />
    ),
  ),
  context: defineLab(
    [
      choice('Target', ['Issue record', 'Cover image']),
      choice('Actions', ['Navigate', 'Manage', 'Toggle columns', 'Sort order']),
      choice('Size', ['Small', 'Medium', 'Large'], 'Medium'),
    ],
    ([target, actions, size]) => (
      <ContextMenu
        id="record-options"
        size={sizes(size)}
        trigger="Record options"
        label="Record options"
        items={
          actions === 'Navigate'
            ? [
                { value: 'desk', label: 'Open editorial desk', href: '/examples/html/' },
                {
                  value: 'draft',
                  label: 'Open draft issues',
                  href: '/examples/html/?status=draft',
                },
              ]
            : actions === 'Manage'
              ? [
                  { value: 'rename', label: 'Rename', icon: <Icon name="pencil" /> },
                  { value: 'copy', label: 'Copy link', icon: <Icon name="link" /> },
                  {
                    value: 'delete',
                    label: 'Delete record',
                    icon: <Icon name="trash-2" />,
                    tone: 'danger',
                    separator: true,
                  },
                ]
              : actions === 'Toggle columns'
                ? [
                    { value: 'author', label: 'Author', kind: 'checkbox', checked: true },
                    { value: 'credit', label: 'Photo credit', kind: 'checkbox' },
                  ]
                : [
                    { value: 'new', label: 'Newest first', kind: 'radio', checked: true },
                    { value: 'old', label: 'Oldest first', kind: 'radio' },
                  ]
        }
      >
        {(actions === 'Toggle columns' || actions === 'Sort order') && (
          <style>{`
          [data-fui="context"]:has([data-value="author"][aria-checked="false"]) [data-column="author"],
          [data-fui="context"]:has([data-value="credit"][aria-checked="false"]) [data-column="credit"] { display: none }
          [data-editions] { flex-direction: column }
          [data-fui="context"]:has([data-value="old"][aria-checked="true"]) [data-editions] { flex-direction: column-reverse }
        `}</style>
        )}
        {target === 'Cover image' ? (
          <figure data-part="photo-proof">
            <img
              src="/examples/html/art/sunset.webp"
              alt="An orange sky on the cover proof"
              width={280}
              height={150}
              loading="lazy"
            />
            <figcaption>Issue 12 · Pico</figcaption>
          </figure>
        ) : (
          <p>
            <strong>Notes from the west coast</strong>
            <br />
            Issue 12 · Autumn edition
          </p>
        )}
        {actions === 'Toggle columns' && (
          <p>
            <small data-column="author">
              Editor · Ana Freitas
              <br />
            </small>
            <small data-column="credit">Photography · Field desk</small>
          </p>
        )}
        {actions === 'Sort order' && (
          <ol data-editions="" style={{ display: 'flex', paddingInlineStart: '1.25rem' }}>
            <li>Issue 12 · Autumn</li>
            <li>Issue 11 · Summer</li>
            <li>Issue 10 · Spring</li>
          </ol>
        )}
      </ContextMenu>
    ),
  ),
  composer: defineLab(
    [
      choice('Layout', ['Panel', 'Inline', 'Borderless']),
      choice('Tools', ['Writing tools', 'Send only']),
      choice('Send key', ['Control or Command + Enter', 'Enter']),
      choice('Appearance', ['Outline', 'Soft']),
      choice('Tone', ['Neutral', 'Warning']),
      choice('Size', ['Small', 'Medium', 'Large'], 'Medium'),
    ],
    ([layout, tools, key, look, tone, size]) => (
      <Composer
        id="desk-note"
        label="Editorial message"
        localReceipt="Local message"
        name="message"
        hideLabel
        placeholder="Send a note to the editorial desk…"
        inline={layout === 'Inline'}
        variant={layout === 'Borderless' ? 'input' : undefined}
        rows={2}
        maxRows={5}
        submitKey={key === 'Enter' ? 'enter' : undefined}
        appearance={look === 'Soft' ? 'soft' : undefined}
        tone={tone === 'Warning' ? 'warning' : undefined}
        size={size === 'Small' ? 'sm' : size === 'Large' ? 'lg' : undefined}
        sendLabel="Send note"
        sendIcon={<Icon name="send" />}
        clearLabel={tools === 'Send only' ? false : 'Clear draft'}
        clearIcon={<Icon name="rotate-ccw" />}
        attachments={
          tools === 'Writing tools'
            ? { name: 'attachments', label: 'Attach files', multiple: true }
            : undefined
        }
        actionsLeading={
          tools === 'Writing tools' ? (
            <>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                data-insert="For review: "
                aria-label="Insert review prompt"
              >
                <Icon name="slash" />
              </Button>
              <Popover
                id="writing-tools"
                trigger={<Icon name="sliders-horizontal" label="Writing prompts" />}
                label="Writing prompts"
              >
                <Stack>
                  <strong>Writing prompts</strong>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-insert="Photo credit: "
                    data-popover-close=""
                  >
                    Insert photo credit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    data-insert="Deadline: "
                    data-popover-close=""
                  >
                    Insert deadline
                  </Button>
                </Stack>
              </Popover>
            </>
          ) : undefined
        }
      />
    ),
  ),
  editor: defineLab(
    [
      choice('Toolbar', ['Essentials', 'Article', 'Prose', 'More formats', 'Styles of your own']),
      choice('Typing', ['Plain', 'Markdown shortcuts']),
      choice('Word count', ['Visible', 'Hidden']),
      choice('Tools', ['Above the text', 'Beside a selection']),
      choice('Appearance', ['Outline', 'Soft', 'Frameless']),
      choice('Size', ['Small', 'Medium', 'Large'], 'Medium'),
      choice('State', ['Editable', 'Read only', 'Disabled']),
    ],
    ([toolbar, typing, count, place, look, size, state]) => (
      <Editor
        label="Editor’s note"
        name="note"
        defaultText="The first ferry arrives just after sunrise."
        markdown={typing === 'Markdown shortcuts'}
        wordCount={count === 'Visible'}
        toolbar={place === 'Beside a selection' ? 'bubble' : undefined}
        appearance={look === 'Soft' ? 'soft' : look === 'Frameless' ? 'frameless' : undefined}
        size={size === 'Small' ? 'sm' : size === 'Large' ? 'lg' : undefined}
        readOnly={state === 'Read only'}
        disabled={state === 'Disabled'}
        tools={
          toolbar === 'Essentials'
            ? ['bold', 'italic', 'undo', 'redo']
            : toolbar === 'Article'
              ? ['heading', 'paragraph', 'quote', 'list', 'ordered', 'lift', 'undo', 'redo']
              : toolbar === 'Prose'
                ? ['bold', 'italic', 'code', 'link', 'quote']
                : toolbar === 'More formats'
                  ? [
                      'underline',
                      'strike',
                      'highlight',
                      'align-start',
                      'align-center',
                      'align-end',
                      'align-justify',
                    ]
                  : ['style', 'bold', 'italic', 'small-caps']
        }
        formats={
          toolbar === 'Styles of your own'
            ? [
                { name: 'lead', label: 'Lead', type: 'paragraph' },
                { name: 'note', label: 'Note', type: 'paragraph' },
                { name: 'small-caps', label: 'Small caps' },
              ]
            : undefined
        }
      />
    ),
  ),
  gallery: defineLab(
    [
      choice('Shape', ['4 to 3', 'Square', 'Portrait', 'Wide', 'Their own']),
      choice('Columns', ['As many as fit', '3', '4'], '3', ['Shape', 'Their own']),
      choice('Picture', ['Fills its place', 'All of it'], undefined, ['Shape', 'Their own']),
      choice('Words', ['None', 'Title and line', 'With a status'], undefined, ['Items', 'None']),
      choice('On the picture', ['Nothing', 'Label', 'Menu'], undefined, [
        'Items',
        'Loading',
        'None',
      ]),
      choice('A click', ['Opens the picture', 'Follows a link', 'Does nothing']),
      choice('Boxes', ['Off', 'On'], undefined, ['Items', 'Loading', 'None']),
      choice('Order', ['Fixed', 'Sortable']),
      choice('Items', ['Pictures', 'Loading', 'None']),
      choice('Appearance', ['Plain', 'Framed']),
      scale,
    ],
    ([shape, columns, picture, words, over, click, boxes, order, state, appearance, size]) => (
      <Gallery
        label="Evenings on the channel"
        ratio={
          shape === 'Their own'
            ? 'auto'
            : shape === '4 to 3'
              ? undefined
              : (shape.toLowerCase() as 'square' | 'portrait' | 'wide')
        }
        columns={
          shape === 'Their own' || columns === 'As many as fit'
            ? undefined
            : (Number(columns) as 3 | 4)
        }
        fit={shape !== 'Their own' && picture === 'All of it' ? 'contain' : undefined}
        viewer={click === 'Opens the picture'}
        selectable={boxes === 'On' || undefined}
        sortable={order === 'Sortable' || undefined}
        appearance={appearance === 'Framed' ? 'framed' : undefined}
        size={sizes(size)}
        loading={state === 'Loading' ? 6 : undefined}
        loadingLines={words === 'None' ? 0 : 2}
        empty={
          <EmptyState
            size="sm"
            icon={<Icon name="image" />}
            title="No photographs yet"
            description="The first ones you add will show here."
          />
        }
        defaultItems={
          state === 'Pictures'
            ? photos.map(([value, title, line, status, tone, width, height]) => ({
                value,
                alt: title,
                src: '/examples/html/art/' + value + '.webp',
                full:
                  click === 'Opens the picture'
                    ? '/examples/html/art/' + value + '.webp'
                    : undefined,
                caption: title,
                width,
                height,
                title: words === 'None' && click !== 'Follows a link' ? undefined : title,
                href: click === 'Follows a link' ? '/examples/html/' : undefined,
                description: words === 'None' ? undefined : line,
                status: words === 'With a status' && (
                  <Badge dot variant={tone}>
                    {status}
                  </Badge>
                ),
                over: over === 'Label' && <Badge>Issue 12</Badge>,
                actions: over === 'Menu' && (
                  <Dropdown
                    id={value + '-photo'}
                    align="end"
                    label={<Icon name="ellipsis" />}
                    triggerProps={{
                      'aria-label': 'Actions for ' + title,
                      'data-indicator': 'none',
                      iconOnly: true,
                      size: 'sm',
                    }}
                    items={[
                      { value: 'cover', label: 'Use as cover' },
                      { value: 'edit', label: 'Edit the caption' },
                    ]}
                  />
                ),
              }))
            : []
        }
      />
    ),
  ),
  'week-planner': defineLab(
    [
      choice('Days', ['One', 'Three', 'Five', 'Seven'], 'Five'),
      choice('Clock', ['12 hours', '24 hours']),
      choice('Colors', ['One', 'By kind'], 'By kind'),
      choice('Changes', ['Allowed', 'None']),
      choice('Size', ['Small', 'Medium'], 'Medium'),
    ],
    ([days, clock, colors, changes, size]) => (
      <WeekPlanner
        label="Edition week"
        days={({ One: 1, Three: 3, Five: 5, Seven: 7 } as const)[days as 'One']}
        day="2027-03-09"
        now="2027-03-09T11:20"
        to="16:00"
        weekStartsOn="monday"
        hourCycle={clock === '24 hours' ? 24 : undefined}
        size={size === 'Small' ? 'sm' : undefined}
        readOnly={changes === 'None' || undefined}
        kinds={colors === 'By kind' ? ['Together', 'On my own'] : undefined}
        defaultEvents={[
          { id: 'start', name: 'Week start', day: '2027-03-08', start: '09:00', end: '10:00' },
          { id: 'proofs', name: 'Proofs', day: '2027-03-09', start: '09:30', end: '11:00' },
          { id: 'layout', name: 'Layout', day: '2027-03-09', start: '13:00', end: '15:30' },
          { id: 'preface', name: 'Preface', day: '2027-03-10', start: '10:00', end: '12:00' },
          { id: 'press', name: 'Press check', day: '2027-03-11', start: '11:00', end: '14:00' },
          { id: 'mail', name: 'Letters', day: '2027-03-12', start: '09:00', end: '10:30' },
        ]
          // The days in view, which are all that the HTML has.
          .filter(({ day }) => {
            const last = { One: '2027-03-09', Three: '2027-03-11' }[days];
            return !last || (day >= '2027-03-09' && day <= last);
          })
          .map((event) => ({
            ...event,
            kind: colors === 'One' ? undefined : event.id.startsWith('p') ? 2 : 1,
          }))}
      />
    ),
  ),
  kanban: defineLab(
    [
      choice('Cards', ['Headlines', 'Expandable briefs']),
      choice('Ordering', ['Across stages', 'Across and within stages']),
      choice('Lanes', ['Plain', 'Colored, with a limit']),
      scale,
    ],
    ([cards, ordering, lanes, size]) => (
      <Kanban
        label="Edition production"
        lanes={
          lanes === 'Plain'
            ? stages
            : [
                { ...stages[0], tone: 'info', limit: 2 },
                { ...stages[1], tone: 'success', limit: 1 },
              ]
        }
        size={sizes(size)}
        reorderable={ordering === 'Across and within stages'}
        defaultCards={[
          ['ferry', 'The morning ferry', 'desk', 'Verify the harbor timetable and the lead image.'],
          [
            'studio',
            'Letterpress on São Miguel',
            'desk',
            'Confirm the studio credit and choose two details.',
          ],
          ['pico', 'A walking map of Pico', 'press', 'Collect the final cartographer’s proof.'],
        ].map(([id, title, lane, brief]) => ({
          id,
          title,
          lane,
          details: cards === 'Expandable briefs' ? brief : undefined,
        }))}
      />
    ),
  ),
  popover: defineLab(
    [
      choice('Trigger', ['Click', 'Hover or focus']),
      choice('Position', positions, 'Bottom'),
      choice('Align', ['Start', 'Center', 'End']),
      choice('Arrow', ['Hidden', 'Visible']),
      choice('Size', ['Small', 'Medium', 'Large'], 'Medium'),
      choice('Panel', ['Edition details', 'Display preferences']),
    ],
    ([trigger, side, align, arrow, size, panel]) => (
      <Popover
        id="layout-notes"
        trigger={panel}
        label={panel}
        hover={trigger === 'Hover or focus'}
        position={position(side)}
        align={unless(side === 'Left' || side === 'Right' ? 'Center' : 'Start', align)}
        arrow={arrow === 'Visible'}
        size={size === 'Small' ? 'sm' : size === 'Large' ? 'lg' : undefined}
      >
        {panel === 'Edition details' ? (
          <Stack>
            <strong>Issue 12 · Pico</strong>
            <span>Autumn print edition</span>
            <a href="/examples/html/">Open editorial desk</a>
          </Stack>
        ) : (
          <Stack>
            <strong>Display preferences</strong>
            <label>
              <Checkbox defaultChecked /> Show photo credits
            </label>
            <label>
              <Checkbox /> Show issue numbers
            </label>
            <Button type="button" size="sm" data-popover-close="">
              Done
            </Button>
          </Stack>
        )}
      </Popover>
    ),
  ),
  tooltip: defineLab(
    [
      choice('Trigger', ['Hover or focus', 'Press for help']),
      choice('Position', positions),
      choice('Appearance', ['Solid', 'Outline']),
      choice('Size', ['Regular', 'Large']),
      choice('Arrow', ['Hidden', 'Visible']),
    ],
    ([trigger, side, appearance, size, arrow]) => (
      <Tooltip
        id="proof-hint"
        position={position(side)}
        appearance={unless('Solid', appearance)}
        size={size === 'Large' ? 'lg' : undefined}
        arrow={arrow === 'Visible'}
        activatable={trigger === 'Press for help'}
        content={trigger === 'Press for help' ? 'Copies per edition' : 'Open the workspace'}
      >
        {trigger === 'Press for help' ? (
          <Button type="button" size="sm" variant="secondary">
            What is circulation?
          </Button>
        ) : (
          <a href="/examples/html/">Editorial desk</a>
        )}
      </Tooltip>
    ),
  ),
  'work-steps': defineLab(
    [
      choice('State', Object.keys(work), 'Asks'),
      choice('Steps', ['Three', 'With smaller ones', 'None']),
      choice('Details', ['Shown', 'Hidden'], 'Shown', ['Steps', 'None']),
    ],
    ([now, count, details]) => {
      const [state, line, last] = work[now];
      const isPlain = details === 'Hidden';
      const steps: WorkStep[] = [
        {
          id: 'read',
          label: 'Read the April invoices',
          detail: isPlain ? undefined : '14 invoices',
          state: 'done',
          steps:
            count === 'With smaller ones'
              ? [
                  { id: 'paper', label: 'Those on paper', state: 'done' },
                  { id: 'mail', label: 'Those in the mail', state: 'done' },
                ]
              : undefined,
        },
        {
          id: 'march',
          label: 'Compared them with March',
          detail: isPlain ? undefined : '€1,180 more',
          state: 'done',
        },
        isPlain ? { ...last, detail: undefined } : last,
      ];
      return (
        <WorkSteps
          id="april-work"
          aria-label="Why April cost more"
          state={state}
          label={line}
          steps={count === 'None' ? undefined : steps}
          ask={
            <>
              <p>
                {state === 'failed'
                  ? 'The bank did not answer. What is done stays done.'
                  : 'To see if the rent was paid twice. I can only read there.'}
              </p>
              <Button type="submit" size="sm" value="yes">
                {state === 'failed' ? 'Try again' : 'Allow'}
              </Button>
              <Button type="submit" size="sm" variant="ghost" value="no">
                Not now
              </Button>
            </>
          }
          answer={
            state === 'done' && (
              <p>
                The rent was paid twice in April
                <SourceMark
                  count={1}
                  name="bank account"
                  href="/examples/html/saldo/payments/"
                  content="Two payments of €940, on 1 and on 3 April."
                />
                .
              </p>
            )
          }
        />
      );
    },
    {
      reply: {
        choice: 'State',
        to: (value) => (value === 'yes' ? ['At work', 'Done'] : ['Stopped']),
      },
    },
  ),
};
