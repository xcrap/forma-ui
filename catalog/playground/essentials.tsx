import {
  Avatar,
  Badge,
  Brand,
  Breadcrumbs,
  Callout,
  Flag,
  Heading,
  Icon,
  Item,
  Navbar,
  Pagination,
  Profile,
  Radio,
  RadioGroup,
  Skeleton,
  Slider,
  Stack,
  Text,
  Timeline,
  TimelineItem,
  Toggle,
} from '@forma-ui/react';
import { choice, defineLab } from './model';

const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : 'md');
const desk = '/examples/html/';
const drafts = desk + '?status=draft';
const published = desk + '?status=published';

export const essentialLabs = {
  brand: defineLab(
    [
      choice('Lockup', ['Mark and name', 'Mark only']),
      choice('Mark', ['Layers', 'Archive', 'Globe']),
    ],
    ([lockup, mark]) => (
      <Brand
        href={desk}
        data-display={lockup === 'Mark only' ? 'mark' : undefined}
        aria-label={lockup === 'Mark only' ? 'Edition home' : undefined}
        mark={
          <Icon name={mark === 'Layers' ? 'layers' : mark === 'Archive' ? 'archive' : 'globe'} />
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
      choice('Path', ['Full', 'Short']),
    ],
    ([separator, first, path]) => {
      const home = first === 'Text' ? 'Desk' : <Icon name="house" label="Desk" />;
      const items = [
        { label: home, href: desk },
        ...(path === 'Full' ? [{ label: 'Published', href: published }] : []),
        { label: 'Island guide' },
      ];
      return (
        <Breadcrumbs
          label="Story location"
          items={items}
          data-separator={separator.toLowerCase()}
        />
      );
    },
  ),
  callout: defineLab(
    [
      choice('Tone', ['Info', 'Success', 'Warning', 'Danger']),
      choice('Icon', ['Visible', 'Hidden']),
      choice('Action', ['Link', 'None']),
    ],
    ([tone, icon, action]) => {
      const states = {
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
          heading={title}
          icon={icon === 'Visible' ? <Icon name={glyph} /> : undefined}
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
          data-shape={shape === 'Circle' ? 'circle' : undefined}
        />
      );
    },
  ),
  heading: defineLab(
    [
      choice('Size', ['Small', 'Medium', 'Large', 'Display'], 'Large'),
      choice('Heading level', ['H2', 'H3', 'H4']),
      choice('Subheading', ['None', 'Below']),
    ],
    ([size, level, subheading]) => (
      <section>
        <Heading
          level={level === 'H2' ? 2 : level === 'H3' ? 3 : 4}
          size={size === 'Display' ? 'xl' : sizes(size)}
        >
          Letters from the Atlantic
        </Heading>
        {subheading === 'Below' && (
          <Text tone="muted">Dispatches from our island correspondents.</Text>
        )}
      </section>
    ),
  ),
  icon: defineLab(
    [
      choice('Icon', ['Paperclip', 'Send', 'Bell', 'Star', 'Undo', 'Slash']),
      scale,
      choice('Color', ['Default', 'Accent', 'Muted']),
    ],
    ([icon, size, tone]) => {
      const glyphs = {
        Paperclip: 'paperclip',
        Send: 'send',
        Bell: 'bell',
        Star: 'star',
        Undo: 'rotate-ccw',
        Slash: 'slash',
      } as const;
      return (
        <Icon
          name={glyphs[icon as keyof typeof glyphs]}
          size={sizes(size)}
          label={icon}
          data-tone={tone.toLowerCase()}
        />
      );
    },
  ),
  item: defineLab(
    [
      choice('Leading media', ['Document', 'Archive', 'None']),
      choice('Trailing', ['Chevron', 'Status', 'None']),
      choice('Description', ['Visible', 'Hidden']),
    ],
    ([leading, trailing, description]) => (
      <Item
        href={drafts}
        leading={
          leading === 'None' ? undefined : (
            <Icon name={leading === 'Document' ? 'file-text' : 'archive'} />
          )
        }
        trailing={
          trailing === 'Chevron' ? (
            <Icon name="chevron-right" />
          ) : trailing === 'Status' ? (
            <Badge data-dot="" variant="success">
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
  navbar: defineLab(
    [
      choice('Navigation', ['Text', 'With icons']),
      choice('Active page', ['Desk', 'Drafts', 'Published']),
      choice('Brand', ['Visible', 'Hidden']),
    ],
    ([style, active, brand]) => (
      <Navbar
        label="Edition navigation"
        brand={
          brand === 'Visible' ? (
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
            aria-current={label === active ? 'page' : undefined}
          >
            {style === 'With icons' && (
              <Icon size="sm" name={(['house', 'file-text', 'archive'] as const)[i]} />
            )}
            {label}
          </a>
        ))}
      </Navbar>
    ),
  ),
  pagination: defineLab(
    [
      choice('Navigation', ['Page numbers', 'Previous and next']),
      choice('Initial page', ['1', '2', '3']),
    ],
    ([nav, selected]) => {
      const stories = ['Into the caldera', 'The harbour at dusk', 'A vineyard on lava'];
      return (
        <Stack>
          <div id="issue-proof-list" aria-live="polite">
            {stories.map((story, i) => (
              <Text key={story} id={'issue-proof-' + (i + 1)} data-page={i + 1}>
                {story}
              </Text>
            ))}
          </div>
          <Pagination
            label="Issue proofs"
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
      scale,
    ],
    ([avatar, detail, size]) => (
      <Profile
        avatar={
          <Avatar size={sizes(size)}>{avatar === 'Initials' ? 'LM' : <Icon name="user" />}</Avatar>
        }
        name="Leonor Melo"
        detail={detail === 'Name and role' ? 'Photo editor' : undefined}
      />
    ),
  ),
  radio: defineLab(
    [
      choice('Layout', ['Cards', 'Inline', 'Stacked']),
      choice('Descriptions', ['Visible', 'Hidden']),
      choice('Initial choice', ['Standard', 'Express']),
    ],
    ([layout, detail, initial]) => (
      <RadioGroup
        legend="Print delivery"
        data-variant={layout === 'Stacked' ? undefined : layout.toLowerCase()}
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
    [choice('Content', ['Profile', 'Text', 'Image']), choice('Animation', ['Shimmer', 'Static'])],
    ([content, motion]) => {
      const animation = motion === 'Static' ? 'static' : undefined;
      return content === 'Profile' ? (
        <div data-part="skeleton-profile" role="status" aria-label="Loading profile">
          <Skeleton shape="avatar" data-animation={animation} />
          <div>
            <Skeleton data-animation={animation} />
            <Skeleton data-animation={animation} />
          </div>
        </div>
      ) : (
        <Stack
          role="status"
          aria-label={'Loading ' + content.toLowerCase()}
          style={{ width: 'min(18rem, 100%)' }}
        >
          {content === 'Image' ? (
            <Skeleton shape="block" data-animation={animation} />
          ) : (
            <>
              <Skeleton data-animation={animation} />
              <Skeleton data-animation={animation} />
            </>
          )}
        </Stack>
      );
    },
  ),
  slider: defineLab(
    [
      choice('Increment', ['1', '5', '10'], '5'),
      choice('Maximum', ['50', '100'], '100'),
      choice('State', ['Enabled', 'Disabled']),
    ],
    ([step, max, state]) => (
      <Slider
        label="Proof scale"
        id="proof-scale"
        name="scale"
        min={0}
        max={Number(max)}
        step={Number(step)}
        unit="%"
        defaultValue={Number(max) === 50 ? 30 : 60}
        disabled={state === 'Disabled'}
      />
    ),
  ),
  text: defineLab(
    [scale, choice('Color', ['Default', 'Muted', 'Accent']), choice('Link', ['None', 'Inline'])],
    ([size, tone, link]) => (
      <Text
        size={sizes(size)}
        tone={tone === 'Default' ? 'default' : tone === 'Muted' ? 'muted' : 'accent'}
      >
        The print edition is ready.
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
      choice('Current step', ['Submitted', 'In review', 'Published'], 'In review'),
      choice('Details', ['Visible', 'Hidden']),
    ],
    ([direction, current, details]) => {
      const steps = ['Submitted', 'In review', 'Published'];
      const index = steps.indexOf(current);
      return (
        <Timeline aria-label="Publication progress" data-orientation={direction.toLowerCase()}>
          {steps.map((step, i) => (
            <TimelineItem
              key={step}
              heading={step}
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
      choice('Content', ['Icon and label', 'Icon only', 'Label only']),
      scale,
      choice('Initial state', ['Off', 'On', 'Disabled']),
    ],
    ([content, size, initial]) => (
      <Toggle
        size={sizes(size)}
        defaultPressed={initial === 'On'}
        disabled={initial === 'Disabled'}
        aria-label={content === 'Icon only' ? 'Bookmark story' : undefined}
      >
        {content !== 'Label only' && <Icon name="bookmark" size="sm" />}
        {content !== 'Icon only' && 'Bookmark story'}
      </Toggle>
    ),
  ),
};
