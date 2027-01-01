import {
  Avatar,
  Badge,
  Brand,
  Breadcrumbs,
  Button,
  Callout,
  Cluster,
  Dropdown,
  Flag,
  Heading,
  HoldButton,
  Icon,
  Item,
  Knob,
  Link,
  Navbar,
  PageHeader,
  Pagination,
  Profile,
  Radio,
  RadioGroup,
  Ruler,
  Skeleton,
  Slider,
  Stack,
  SwipeAction,
  SwipeList,
  SwipeListItem,
  TabLinks,
  Text,
  Timeline,
  TimelineItem,
  Toggle,
  type Tone,
} from 'formafui/react';
import { choice, defineLab, unless } from './model';

const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : undefined);
/** A Navbar over the page, with its words under every icon, beside the chosen one, or none. */
const floating = ['Floating', 'Floating, one word', 'Floating, no words'];
/** How many proofs were printed at each scale. */
const proofs = [
  2, 2, 3, 5, 6, 8, 7, 10, 14, 14, 17, 14, 17, 16, 18, 17, 13, 13, 12, 12, 10, 7, 8, 6, 7, 6, 6, 8,
  7, 7, 8, 7, 5, 5, 3, 2, 1, 1, 1, 0,
];
const desk = '/examples/html/';
const drafts = desk + '?status=draft';
const published = desk + '?status=published';

export const essentialLabs = {
  brand: defineLab(
    [
      choice('Lockup', ['Mark and name', 'Mark only']),
      choice('Mark', ['Layers', 'Archive', 'Globe', 'None']),
      scale,
    ],
    ([lockup, mark, size]) => (
      <Brand
        href={desk}
        display={lockup === 'Mark only' ? 'mark' : undefined}
        size={sizes(size)}
        aria-label={lockup === 'Mark only' ? 'Edition home' : undefined}
        mark={
          mark === 'None' ? undefined : (
            <Icon name={mark === 'Layers' ? 'layers' : mark === 'Archive' ? 'archive' : 'globe'} />
          )
        }
      >
        Edition
      </Brand>
    ),
  ),
  breadcrumbs: defineLab(
    [
      choice('Separator', ['Chevron', 'Slash']),
      choice('First item', ['Text', 'Home icon']),
      choice('Path', ['Full', 'Short', 'Long']),
      scale,
    ],
    ([separator, first, path, size]) => {
      const home = first === 'Text' ? 'Desk' : <Icon name="house" label="Desk" />;
      const items = [
        { label: home, href: desk },
        ...(path === 'Long' ? [{ label: 'Archive', href: desk + '?view=archive' }] : []),
        ...(path === 'Long' ? [{ label: 'Issue 12', href: desk + '?view=issue' }] : []),
        ...(path === 'Short' ? [] : [{ label: 'Published', href: published }]),
        { label: 'Island guide' },
      ];
      return (
        <Breadcrumbs
          label="Guide location"
          maxItems={path === 'Long' ? 3 : undefined}
          size={sizes(size)}
          items={items}
          separator={unless('Chevron', separator)}
        />
      );
    },
  ),
  callout: defineLab(
    [
      choice('Tone', ['Neutral', 'Accent', 'Info', 'Success', 'Warning', 'Danger'], 'Info'),
      choice('Appearance', ['Soft', 'Outline', 'Solid', 'Ghost']),
      scale,
      choice('Icon', ['Visible', 'Hidden']),
      choice('Action', ['Link', 'Button', 'Button at the end', 'None']),
      choice('Dismiss button', ['Hidden', 'Visible']),
    ],
    ([tone, appearance, size, icon, action, dismiss]) => {
      const states = {
        Neutral: ['neutral', 'file-text', 'House style', 'Write place names as people there do.'],
        Accent: ['accent', 'star', 'Editor’s choice', 'This story leads the autumn issue.'],
        Info: ['info', 'info', 'New edition', 'The Atlantic issue is now available.'],
        Success: [
          'success',
          'circle-check',
          'Proof approved',
          'The issue is ready for production.',
        ],
        Warning: ['warning', 'clock', 'Review due', 'The next review closes at noon.'],
        Danger: ['danger', 'triangle-alert', 'Credit missing', 'Add a credit before publishing.'],
      } as const;
      const [color, glyph, title, note] = states[tone as keyof typeof states];
      return (
        <Callout
          tone={color}
          appearance={unless('Soft', appearance)}
          size={sizes(size)}
          heading={title}
          icon={icon === 'Visible' ? <Icon name={glyph} /> : undefined}
          actions={
            action.startsWith('Button') ? (
              <Button size="sm" variant="secondary">
                Open the desk
              </Button>
            ) : undefined
          }
          layout={action === 'Button at the end' ? 'inline' : undefined}
          dismissible={dismiss === 'Visible'}
        >
          {note}
          {action === 'Link' && (
            <>
              {' '}
              <a href={desk}>Open the desk</a>
            </>
          )}
        </Callout>
      );
    },
  ),
  flag: defineLab(
    [
      choice('Country', ['Portugal', 'Canada', 'Japan', 'Brazil']),
      scale,
      choice('Shape', ['Rectangle', 'Circle']),
    ],
    ([country, size, shape]) => {
      const codes = { Portugal: 'PT', Canada: 'CA', Japan: 'JP', Brazil: 'BR' };
      return (
        <Flag
          country={codes[country as keyof typeof codes]}
          label={country}
          size={sizes(size)}
          shape={shape === 'Circle' ? 'circle' : undefined}
        />
      );
    },
  ),
  heading: defineLab(
    [
      choice('Size', ['Small', 'Medium', 'Large', 'XL', '2XL', 'Display'], 'Large'),
      choice('Heading level', ['H2', 'H3', 'H4']),
      choice('Alignment', ['Start', 'Center', 'End']),
      choice('Lines', ['All', 'One']),
      choice('Subheading', ['None', 'Below']),
    ],
    ([size, level, align, lines, subheading]) => (
      <section>
        <Heading
          level={level === 'H2' ? 2 : level === 'H3' ? 3 : 4}
          size={/XL|Display/.test(size) ? unless('Medium', size) : sizes(size)}
          align={unless('Start', align)}
          lines={lines === 'One' ? 1 : undefined}
        >
          Letters from the Atlantic, written on the morning ferry between the islands
        </Heading>
        {subheading === 'Below' && (
          <Text tone="muted" align={unless('Start', align)}>
            Dispatches from our island correspondents.
          </Text>
        )}
      </section>
    ),
  ),
  'hold-button': defineLab(
    [
      choice('Shape', ['Wide', 'Round', 'Icon only']),
      choice('Tone', ['Neutral', 'Info', 'Success', 'Warning', 'Danger'], 'Danger'),
      choice('Appearance', ['Soft', 'Solid']),
      scale,
      choice('Time', ['Short', 'Regular', 'Long'], 'Regular'),
      choice('At the end', ['Tick', 'Ready again']),
      choice('Width', ['Label', 'Full'], 'Label', ['Shape', 'Round', 'Icon only']),
      choice('State', ['Ready', 'Loading', 'Disabled']),
    ],
    ([shape, tone, look, size, time, end, width, state]) => {
      const isSmall = shape === 'Icon only';
      return (
        <HoldButton
          shape={shape === 'Round' ? 'round' : undefined}
          iconOnly={isSmall || undefined}
          tone={unless<Tone>('Neutral', tone)}
          appearance={look === 'Solid' ? 'solid' : undefined}
          size={sizes(size)}
          duration={time === 'Short' ? 600 : time === 'Long' ? 2000 : undefined}
          doneTick={end === 'Tick' || undefined}
          fullWidth={(shape === 'Wide' && width === 'Full') || undefined}
          loading={state === 'Loading' || undefined}
          disabled={state === 'Disabled'}
          icon={shape === 'Round' ? <Icon name="trash-2" /> : undefined}
          aria-label={isSmall ? 'Hold to delete' : undefined}
        >
          {isSmall ? <Icon name="trash-2" /> : 'Hold to delete'}
        </HoldButton>
      );
    },
  ),
  icon: defineLab(
    [
      choice('Icon', ['Paperclip', 'Send', 'Bell', 'Star', 'Undo', 'Slash', 'Circle']),
      scale,
      choice('Color', ['Default', 'Muted', 'Accent', 'Info', 'Success', 'Warning', 'Danger']),
    ],
    ([icon, size, tone]) => {
      const glyphs = {
        Paperclip: 'paperclip',
        Send: 'send',
        Bell: 'bell',
        Star: 'star',
        Undo: 'rotate-ccw',
        Slash: 'slash',
        Circle: 'circle',
      } as const;
      return (
        <Icon
          name={glyphs[icon as keyof typeof glyphs]}
          size={sizes(size)}
          label={icon}
          tone={unless<Tone>('Default', tone)}
        />
      );
    },
  ),
  item: defineLab(
    [
      choice('Leading media', ['Document', 'Person', 'None']),
      choice('Trailing', ['Chevron', 'Status', 'None']),
      choice('Description', ['Visible', 'Hidden']),
      choice('Appearance', ['Outline', 'Soft', 'Ghost']),
      choice('State', ['Ready', 'Selected', 'Disabled']),
      scale,
    ],
    ([leading, trailing, description, appearance, state, size]) => (
      <Item
        href={drafts}
        appearance={unless('Outline', appearance)}
        selected={state === 'Selected' || undefined}
        disabled={state === 'Disabled' || undefined}
        size={sizes(size)}
        leading={
          leading === 'None' ? undefined : leading === 'Person' ? (
            <Avatar name="Rui Melo" size="sm" aria-hidden="true" />
          ) : (
            <Icon name="file-text" />
          )
        }
        trailing={
          trailing === 'Chevron' ? (
            <Icon name="chevron-right" />
          ) : trailing === 'Status' ? (
            <Badge dot tone="success">
              Ready
            </Badge>
          ) : undefined
        }
        description={description === 'Visible' ? 'Work waiting for editorial review.' : undefined}
      >
        Draft stories
      </Item>
    ),
  ),
  'swipe-list': defineLab(
    [
      choice('Shape', ['Tiles', 'Round']),
      choice('At the start', ['Nothing', 'One action']),
      choice('At the end', ['One action', 'Two actions'], 'Two actions'),
      choice('Picture', ['Shown', 'Hidden']),
      choice('Rows', ['Medium', 'Small']),
    ],
    ([shape, start, end, picture, size]) => (
      <SwipeList
        aria-label="Albums"
        shape={shape === 'Round' ? 'round' : undefined}
        style={{ inlineSize: '28rem', maxInlineSize: '100%' }}
      >
        {[
          ['Harbor at six', '48 photos'],
          ['Working the black sand', '31 photos'],
          ['Night over Pico', '12 photos'],
        ].map(([name, count]) => (
          <SwipeListItem key={name}>
            <Item
              size={size === 'Small' ? 'sm' : undefined}
              leading={picture === 'Shown' ? <Icon name="image" /> : undefined}
              description={count}
              actions={
                <>
                  {start === 'One action' && (
                    <SwipeAction
                      side="start"
                      value="star"
                      label="Star"
                      icon={<Icon name="star" />}
                      tone="warning"
                    />
                  )}
                  {end === 'Two actions' && (
                    <SwipeAction value="copy" label="Copy" icon={<Icon name="copy" />} />
                  )}
                  <SwipeAction value="send" label="Send" icon={<Icon name="send" />} tone="info" />
                </>
              }
            >
              {name}
            </Item>
          </SwipeListItem>
        ))}
      </SwipeList>
    ),
  ),
  link: defineLab(
    [
      choice('Tone', ['Accent', 'Neutral', 'Muted', 'Info', 'Success', 'Warning', 'Danger']),
      choice('Underline', ['Always', 'Hover', 'None']),
      choice('Icon', ['None', 'Before', 'After']),
      choice('Leaves the site', ['No', 'Yes']),
      choice('Stands', ['By itself', 'In a line of words']),
    ],
    ([tone, underline, icon, external, place]) => {
      const link = (
        <Link
          href={external === 'Yes' ? 'https://example.com/tides' : published}
          tone={unless('Accent', tone)}
          underline={unless('Always', underline)}
          external={external === 'Yes' || undefined}
        >
          {icon === 'Before' && <Icon name="calendar" />}
          The tide tables
          {icon === 'After' && <Icon name="arrow-right" />}
        </Link>
      );
      return place === 'By itself' ? link : <Text>{link} are printed on the last page.</Text>;
    },
  ),
  navbar: defineLab(
    [
      choice('Placement', ['Top', 'Bottom of a phone', ...floating]),
      choice('Navigation', ['Text', 'With icons'], 'Text', ['Placement', ...floating]),
      choice('Current page', ['Filled', 'Underline', 'Text']),
      choice('Menu', ['None', 'Among the links'], 'None', ['Placement', ...floating]),
      choice('Brand', ['Visible', 'Hidden'], 'Visible', ['Placement', ...floating]),
      choice('Actions', ['None', 'One button']),
      scale,
    ],
    ([placement, style, mark, menu, brand, actions, size]) => (
      <Navbar
        id="edition"
        label="Edition navigation"
        placement={placement === 'Top' ? undefined : 'bottom'}
        appearance={floating.includes(placement) ? 'floating' : undefined}
        labels={
          placement === floating[1] ? 'current' : placement === floating[2] ? 'none' : undefined
        }
        current={unless('Filled', mark)}
        size={sizes(size)}
        actions={
          actions === 'None' ? undefined : floating.includes(placement) ? (
            <Button iconOnly aria-label="New story">
              <Icon name="plus" />
            </Button>
          ) : (
            <Button size={sizes(size)}>New story</Button>
          )
        }
        brand={
          brand === 'Visible' && !floating.includes(placement) ? (
            <Brand href={desk} mark={<Icon name="layers" />}>
              Edition
            </Brand>
          ) : undefined
        }
      >
        {(['Desk', 'Drafts', 'Published'] as const).map((label, i) => (
          <a
            key={label}
            href={[desk, drafts, published][i]}
            aria-current={label === 'Desk' ? 'page' : undefined}
          >
            {(style === 'With icons' || floating.includes(placement)) && (
              <Icon
                size={floating.includes(placement) ? undefined : 'sm'}
                name={(['house', 'file-text', 'archive'] as const)[i]}
              />
            )}
            {floating.includes(placement) ? <span data-part="label">{label}</span> : label}
          </a>
        ))}
        {menu !== 'None' && !floating.includes(placement) && (
          <Dropdown
            id="edition-islands"
            label={
              <>
                {style === 'With icons' && <Icon size="sm" name="globe" />}
                Islands
              </>
            }
            triggerProps={{ variant: 'ghost' }}
          >
            <a href={desk + '?island=faial'}>Faial</a>
            <a href={desk + '?island=flores'}>Flores</a>
          </Dropdown>
        )}
      </Navbar>
    ),
  ),
  'page-header': defineLab(
    [
      choice('Title', ['Short', 'Long']),
      choice('Above', ['Nothing', 'Breadcrumbs', 'Back link']),
      choice('Beside', ['Nothing', 'Count', 'Badge']),
      choice('Line of text', ['Visible', 'Hidden']),
      choice('Actions', ['Two', 'One', 'None']),
      choice('Below', ['Nothing', 'Tabs', 'Line']),
      scale,
    ],
    ([title, above, beside, text, actions, below, size]) => (
      <PageHeader
        size={sizes(size)}
        divider={below === 'Line' || undefined}
        above={
          above === 'Breadcrumbs' ? (
            <Breadcrumbs
              label="Story location"
              items={[
                { label: 'Desk', href: desk },
                { label: 'Drafts', href: drafts },
                { label: 'June' },
              ]}
            />
          ) : above === 'Back link' ? (
            <Link tone="muted" underline="hover" href={desk}>
              <Icon name="arrow-left" />
              All issues
            </Link>
          ) : undefined
        }
        title={
          title === 'Short' ? 'June' : 'Letters from the Atlantic, written on the morning ferry'
        }
        count={beside === 'Count' ? 48 : undefined}
        beside={beside === 'Badge' ? <Badge tone="warning">In review</Badge> : undefined}
        description={text === 'Visible' ? 'Eight stories, at the printer on the 28th.' : undefined}
        actions={
          actions === 'None' ? undefined : (
            <>
              {actions === 'Two' && <Button variant="secondary">Preview</Button>}
              <Button>New story</Button>
            </>
          )
        }
      >
        {below === 'Tabs' ? (
          <TabLinks
            label="June"
            appearance="underline"
            items={[
              { label: 'Stories', href: desk, current: true },
              { label: 'Drafts', href: drafts },
            ]}
          />
        ) : undefined}
      </PageHeader>
    ),
  ),
  pagination: defineLab(
    [
      choice('Navigation', ['Page numbers', 'Previous and next', 'Compact']),
      choice('Initial page', ['1', '2', '3']),
      choice('Appearance', ['Ghost', 'Outline', 'Solid']),
      scale,
    ],
    ([nav, selected, look, size]) => {
      const stories = ['Into the caldera', 'The harbor at dusk', 'A vineyard on lava'];
      return (
        <Stack>
          <div id="issue-proof-list" aria-live="polite">
            {stories.map((story, i) => (
              <Text
                key={story}
                id={'issue-proof-' + (i + 1)}
                data-page={i + 1}
                hidden={i + 1 !== Number(selected)}
              >
                {story}
              </Text>
            ))}
          </div>
          <Pagination
            label="Issue proofs"
            layout={nav === 'Compact' ? 'compact' : undefined}
            appearance={unless('Ghost', look)}
            size={sizes(size)}
            targetId="issue-proof-list"
            current={Number(selected)}
            pages={stories.map((_, i) => ({ href: '#issue-proof-' + (i + 1) }))}
            previousLabel={nav === 'Previous and next' ? 'Previous' : undefined}
            nextLabel={nav === 'Previous and next' ? 'Next' : undefined}
          />
        </Stack>
      );
    },
  ),
  profile: defineLab(
    [
      choice('Avatar', ['Initials', 'Person icon']),
      choice('Identity', ['Name and role', 'Name only']),
      choice('Direction', ['Horizontal', 'Vertical']),
      choice('Presence', ['None', 'Online', 'Away']),
      scale,
    ],
    ([avatar, detail, direction, presence, size]) => (
      <Profile
        avatar={
          avatar === 'Person icon' ? (
            <Avatar name="Leonor Melo" presence={unless('None', presence)}>
              <Icon name="user" />
            </Avatar>
          ) : undefined
        }
        name="Leonor Melo"
        detail={detail === 'Name and role' ? 'Photo editor' : undefined}
        presence={unless('None', presence)}
        orientation={unless('Horizontal', direction)}
        size={sizes(size)}
      />
    ),
  ),
  radio: defineLab(
    [
      choice('Layout', ['Cards', 'Inline', 'Stacked']),
      choice('Descriptions', ['Visible', 'Hidden']),
      scale,
      choice('Tone', ['Neutral', 'Info', 'Success', 'Warning', 'Danger']),
      choice('Initial choice', ['Standard', 'Express']),
    ],
    ([layout, detail, size, tone, initial]) => (
      <RadioGroup
        legend="Print delivery"
        layout={unless('Stacked', layout)}
        size={sizes(size)}
        tone={unless<'info' | 'success' | 'warning' | 'danger'>('Neutral', tone)}
      >
        {(['Standard', 'Express'] as const).map((option, i) => (
          <label key={option}>
            <Radio
              name="delivery"
              value={option.toLowerCase()}
              defaultChecked={option === initial}
            />
            <span>
              <strong>{option}</strong>
              {detail === 'Visible' && (
                <small>{i === 0 ? 'Arrives this week.' : 'Arrives tomorrow.'}</small>
              )}
            </span>
          </label>
        ))}
      </RadioGroup>
    ),
  ),
  skeleton: defineLab(
    [
      choice('Content', ['Profile', 'Text', 'Image', 'Button']),
      choice('Animation', ['Shimmer', 'Pulse', 'Static']),
      { ...scale, idle: ['Content', 'Text', 'Image'] },
    ],
    ([content, motion, sized]) => {
      const animation = unless<'pulse' | 'static'>('Shimmer', motion);
      const size = sizes(sized);
      return content === 'Profile' ? (
        <div data-part="skeleton-profile" role="status" aria-label="Loading profile">
          <Skeleton shape="avatar" size={size} animation={animation} />
          <div>
            <Skeleton animation={animation} />
            <Skeleton animation={animation} />
          </div>
        </div>
      ) : (
        <Stack
          role="status"
          aria-label={'Loading ' + content.toLowerCase()}
          style={{ width: '18rem', maxWidth: '100%' }}
        >
          {content === 'Image' ? (
            <Skeleton shape="block" animation={animation} />
          ) : content === 'Button' ? (
            <Skeleton shape="button" size={size} animation={animation} />
          ) : (
            <Skeleton lines={3} animation={animation} />
          )}
        </Stack>
      );
    },
  ),
  slider: defineLab(
    [
      choice('Increment', ['1', '5', '10'], '5'),
      choice('Maximum', ['50', '100'], '100'),
      choice('Thumbs', ['One', 'Two']),
      choice('Amounts', ['None', 'Bars', 'Curve']),
      choice('Marks', ['Hidden', 'Shown']),
      choice('Direction', ['Horizontal', 'Vertical']),
      scale,
      choice('State', ['Enabled', 'Disabled']),
    ],
    ([step, max, thumbs, amounts, marks, direction, size, state]) => (
      <Slider
        label="Proof scale"
        id="proof-scale"
        name="scale"
        min={0}
        max={Number(max)}
        step={Number(step)}
        unit="%"
        defaultValue={thumbs === 'Two' ? [10, 40] : Number(max) === 50 ? 30 : 60}
        amounts={amounts === 'None' ? undefined : proofs}
        face={amounts === 'Curve' ? 'curve' : undefined}
        amountsLabel={amounts === 'None' ? undefined : 'Most proofs are between 20% and 50%.'}
        marks={marks === 'Shown' ? [0, 25, 50] : undefined}
        orientation={unless<'vertical'>('Horizontal', direction)}
        size={sizes(size)}
        disabled={state === 'Disabled'}
      />
    ),
  ),
  knob: defineLab(
    [
      choice('Now', ['Hidden', 'Shown'], 'Shown'),
      choice('Words', ['Name', 'What it does'], 'What it does'),
      choice('Face', ['Ticks', 'Dots', 'Line']),
      choice('Increment', ['0.5', '1'], '0.5'),
      scale,
      choice('Tone', ['Neutral', 'Info', 'Success', 'Warning', 'Danger']),
      choice('State', ['Enabled', 'Disabled']),
    ],
    ([now, words, face, step, size, tone, state]) => (
      <Knob
        label="Bedroom"
        id="bedroom"
        name="goal"
        min={15}
        max={27}
        step={Number(step)}
        unit="°"
        defaultValue={22}
        now={now === 'Shown' ? 20 : undefined}
        line={
          words === 'Name'
            ? undefined
            : { above: 'Up to {value}', same: 'At {value}', below: 'Down to {value}', off: 'Off' }
        }
        face={face === 'Dots' ? 'dots' : face === 'Line' ? 'line' : undefined}
        size={sizes(size)}
        tone={unless<Tone>('Neutral', tone)}
        disabled={state === 'Disabled'}
      />
    ),
  ),
  ruler: defineLab(
    [
      choice('Face', ['Tape', 'Arc']),
      choice('For', ['A weight', 'An angle']),
      choice('Increment', ['0.5', '0.1'], '0.1'),
      scale,
      choice('Tone', ['Neutral', 'Info', 'Success', 'Warning', 'Danger']),
      choice('State', ['Enabled', 'Disabled']),
    ],
    ([face, use, step, size, tone, state]) => (
      <Ruler
        key={use}
        id="amount"
        name="amount"
        {...(use === 'An angle'
          ? { label: 'Straighten', min: -45, max: 45, detent: 5, defaultValue: 3.5, unit: '°' }
          : { label: 'Weight this morning', min: 40, max: 160, defaultValue: 72.5, unit: ' kg' })}
        step={Number(step)}
        face={unless<'arc'>('Tape', face)}
        size={sizes(size)}
        tone={unless<Tone>('Neutral', tone)}
        disabled={state === 'Disabled'}
      />
    ),
  ),
  text: defineLab(
    [
      scale,
      choice('Color', ['Default', 'Muted', 'Accent', 'Danger']),
      choice('Alignment', ['Start', 'Center', 'End']),
      choice('Lines', ['All', 'Two']),
      choice('Link', ['None', 'Inline']),
    ],
    ([size, tone, align, lines, link]) => (
      <Text
        size={sizes(size)}
        tone={unless<Tone | 'muted'>('Default', tone)}
        align={unless('Start', align)}
        lines={lines === 'Two' ? 2 : undefined}
      >
        The print edition is ready. It has the letters from the harbor, the walking map of Pico and
        a recipe that takes a whole Sunday, and it leaves for the islands with the first boat on
        Friday.
        {link === 'Inline' && (
          <>
            {' '}
            <a href={published}>Read our published stories</a>.
          </>
        )}
      </Text>
    ),
  ),
  timeline: defineLab(
    [
      choice('Direction', ['Vertical', 'Horizontal']),
      choice('Times', ['Under the title', 'In a column']),
      choice('Current step', ['Submitted', 'In review', 'Published'], 'In review'),
      choice('Details', ['Visible', 'Hidden']),
      scale,
    ],
    ([direction, times, current, details, size]) => {
      const steps = ['Submitted', 'In review', 'Published'];
      const index = steps.indexOf(current);
      return (
        <Timeline
          aria-label="Publication progress"
          orientation={unless('Vertical', direction)}
          times={times === 'In a column' ? 'start' : undefined}
          size={sizes(size)}
          style={
            times === 'In a column' ? { inlineSize: '24rem', maxInlineSize: '100%' } : undefined
          }
        >
          {steps.map((step, i) => (
            <TimelineItem
              key={step}
              heading={step}
              time={['Mon 09:15', 'Tue 14:30', 'Fri 07:00'][i]}
              state={i === index ? 'current' : i < index ? 'complete' : 'upcoming'}
            >
              {details === 'Visible' && (
                <small>{['Editorial desk', 'Copy team', 'Digital edition'][i]}</small>
              )}
            </TimelineItem>
          ))}
        </Timeline>
      );
    },
  ),
  toggle: defineLab(
    [
      choice('Content', ['Icon and label', 'Icon only', 'Label only', 'With count']),
      choice('Appearance', ['Soft', 'Solid', 'Ghost']),
      choice('Tone', ['Accent', 'Info', 'Success', 'Warning', 'Danger']),
      scale,
      choice('Initial state', ['On', 'Off', 'Disabled']),
    ],
    ([content, look, tone, size, initial]) => (
      <Cluster>
        <Toggle
          appearance={unless('Soft', look)}
          tone={unless<Tone>('Accent', tone)}
          size={sizes(size)}
          count={content === 'With count' ? 24 : undefined}
          defaultPressed={initial === 'On'}
          disabled={initial === 'Disabled'}
          aria-label={content === 'Icon only' ? 'Bookmark story' : undefined}
        >
          {content !== 'Label only' && <Icon name="bookmark" size="sm" />}
          {content !== 'Icon only' && 'Bookmark story'}
        </Toggle>
        <Toggle
          appearance={unless('Soft', look)}
          tone={unless<Tone>('Accent', tone)}
          size={sizes(size)}
        >
          Follow author
        </Toggle>
      </Cluster>
    ),
  ),
};
