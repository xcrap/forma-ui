import {
  Button,
  Carousel,
  Chart,
  Checkbox,
  CommandPalette,
  Composer,
  ContextMenu,
  Editor,
  Icon,
  Kanban,
  Popover,
  Stack,
  Tooltip,
  type OverlayPosition,
} from '@forma-ui/react';
import { choice, defineLab } from './model';

const positions = ['Top', 'Right', 'Bottom', 'Left'];
const position = (value: string) => value.toLowerCase() as OverlayPosition;
const stages = [
  { id: 'desk', title: 'At the desk' },
  { id: 'press', title: 'At press' },
];

export const richLabs = {
  carousel: defineLab(
    [
      choice('Layout', ['Full slide', 'Peek ahead']),
      choice('Navigation', ['Step controls', 'Numbered indicators']),
    ],
    ([layout, navigation]) => (
      <Carousel
        label="Island contact sheet"
        layout={layout === 'Full slide' ? undefined : 'peek'}
        indicators={navigation === 'Numbered indicators'}
        slides={[
          ['vineyard', 'Pico vineyards'],
          ['harbour', 'Harbour at first light'],
          ['flores', 'The highlands of Flores'],
        ].map(([id, title]) => ({
          id,
          label: title,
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
      choice('Mark', ['Bars', 'Line', 'Area']),
      choice('Series', ['Print', 'Print and digital']),
      choice('Density', ['Default', 'Compact']),
    ],
    ([mark, series, density]) => (
      <Chart
        title="Edition circulation"
        labelHeading="Issue"
        valueHeading="Print"
        variant={mark === 'Area' ? 'area' : mark === 'Line' ? 'line' : undefined}
        density={density === 'Compact' ? 'compact' : undefined}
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
      choice('Presentation', ['Dialog', 'Inline']),
      choice('Results', ['Compact', 'Grouped details']),
    ],
    ([presentation, results]) => (
      <CommandPalette
        id="reference"
        trigger="Find a reference"
        label="Find a reference"
        inline={presentation === 'Inline'}
        placeholder="Search the reference…"
        items={[
          ['composer', 'Composer', 'Writing', 'Compose a message'],
          ['editor', 'Rich text editor', 'Writing', 'Edit structured documents'],
          ['chart', 'Chart', 'Reporting', 'Plot an edition’s circulation'],
        ].map(([id, label, group, description]) => ({
          value: id,
          label,
          href: '/#/' + id,
          group: results === 'Grouped details' ? group : undefined,
          description: results === 'Grouped details' ? description : undefined,
        }))}
      />
    ),
  ),
  context: defineLab(
    [
      choice('Target', ['Issue record', 'Cover image']),
      choice('Actions', ['Navigate', 'Manage', 'Toggle columns', 'Sort order']),
    ],
    ([target, actions]) => (
      <ContextMenu
        id="record-options"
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
          [data-ui="context"]:has([data-value="author"][aria-checked="false"]) [data-column="author"],
          [data-ui="context"]:has([data-value="credit"][aria-checked="false"]) [data-column="credit"] { display: none }
          [data-editions] { flex-direction: column }
          [data-ui="context"]:has([data-value="old"][aria-checked="true"]) [data-editions] { flex-direction: column-reverse }
        `}</style>
        )}
        {target === 'Cover image' ? (
          <figure data-part="photo-proof">
            <img
              src="/examples/html/art/vineyard.webp"
              alt="Vineyard cover proof"
              width={280}
              height={150}
              loading="lazy"
            />
            <figcaption>Issue 12 · Pico</figcaption>
          </figure>
        ) : (
          <p>
            <strong>Notes from the vineyard</strong>
            <br />
            Issue 12 · Autumn edition
          </p>
        )}
        {actions === 'Toggle columns' && (
          <p>
            <small data-column="author">
              Editor · Ana Melo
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
    ],
    ([layout, tools, key]) => (
      <Composer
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
                title="Insert review prompt"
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
      choice('Toolbar', ['Essentials', 'Article', 'Prose']),
      choice('Typing', ['Plain', 'Markdown shortcuts']),
      choice('Word count', ['Visible', 'Hidden']),
    ],
    ([toolbar, typing, count]) => (
      <Editor
        label="Editor’s note"
        name="note"
        defaultText="The first ferry arrives just after sunrise."
        markdown={typing === 'Markdown shortcuts'}
        wordCount={count === 'Visible'}
        tools={
          toolbar === 'Essentials'
            ? ['bold', 'italic', 'undo', 'redo']
            : toolbar === 'Article'
              ? ['heading', 'paragraph', 'quote', 'list', 'ordered', 'lift', 'undo', 'redo']
              : ['bold', 'italic', 'code', 'quote']
        }
      />
    ),
  ),
  kanban: defineLab(
    [
      choice('Cards', ['Headlines', 'Expandable briefs']),
      choice('Ordering', ['Across stages', 'Across and within stages']),
    ],
    ([cards, ordering]) => (
      <Kanban
        label="Edition production"
        lanes={stages}
        reorderable={ordering === 'Across and within stages'}
        defaultCards={[
          [
            'ferry',
            'The morning ferry',
            'desk',
            'Verify the harbour timetable and the lead image.',
          ],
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
      choice('Panel', ['Edition details', 'Display preferences']),
    ],
    ([trigger, side, panel]) => (
      <Popover
        id="layout-notes"
        trigger={panel}
        label={panel}
        hover={trigger === 'Hover or focus'}
        position={position(side)}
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
    [choice('Trigger', ['Hover or focus', 'Press for help']), choice('Position', positions)],
    ([trigger, side]) => (
      <Tooltip
        id="proof-hint"
        position={position(side)}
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
};
