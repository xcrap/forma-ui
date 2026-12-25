import {
  AlertDialog,
  Avatar,
  Banner,
  Brand,
  Button,
  Cluster,
  Compare,
  EmptyState,
  Heading,
  HoverCard,
  Icon,
  Kbd,
  Profile,
  Text,
} from '@forma-ui/react';
import { choice, defineLab, unless, type Lab } from './model';

const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : undefined);
const desk = '/examples/html/';

export const surfacesLabs = {
  'alert-dialog': defineLab(
    [
      choice('Intent', ['Neutral', 'Danger'], 'Danger'),
      choice('Guard', ['None', 'Type the name']),
      choice('Icon', ['Hidden', 'Visible']),
      scale,
    ],
    ([intent, guard, icon, size]) => {
      const danger = intent === 'Danger';
      return (
        <AlertDialog
          id="edition-alert"
          tone={danger ? 'danger' : undefined}
          size={sizes(size)}
          trigger={danger ? 'Delete edition' : 'Publish edition'}
          triggerProps={{ variant: 'secondary' }}
          icon={icon === 'Visible' ? <Icon name={danger ? 'trash-2' : 'send'} /> : undefined}
          title={danger ? 'Delete the Pico edition?' : 'Publish the Pico edition?'}
          description={
            danger
              ? 'All 14 stories come off the site today. You cannot undo this.'
              : 'All 14 stories go live now, and 2,100 readers get an email.'
          }
          phrase={guard === 'None' ? undefined : 'Pico edition'}
          confirmLabel={danger ? 'Delete edition' : 'Publish edition'}
          cancelLabel={danger ? 'Keep edition' : 'Not yet'}
        />
      );
    },
  ),
  'hover-card': defineLab(
    [
      choice('Preview', ['Person', 'Story']),
      choice('Position', ['Bottom', 'Top', 'Right']),
      choice('Align', ['Start', 'Center', 'End']),
      choice('Arrow', ['Hidden', 'Visible']),
      scale,
    ],
    ([preview, position, align, arrow, size]) => {
      const linked = (
        <Text>
          {preview === 'Person' ? 'The words and the walk are by' : 'Many of you wrote to us about'}{' '}
          <HoverCard
            id="credit-preview"
            position={unless('Bottom', position)}
            align={unless('Start', align)}
            arrow={arrow === 'Visible'}
            size={sizes(size)}
            content={
              preview === 'Person' ? (
                <>
                  <Profile
                    avatar={<Avatar tone="sage">RM</Avatar>}
                    name="Rui Melo"
                    detail="Writer, Pico"
                  />
                  <span data-part="description">
                    Has picked grapes there every September since school.
                  </span>
                </>
              ) : (
                <>
                  <img
                    data-part="cover"
                    src="/examples/html/art/dawn.webp"
                    alt=""
                    width={560}
                    height={327}
                  />
                  <strong data-part="title">Working the black sand</strong>
                  <span data-part="description">Wine grown between volcanic walls.</span>
                </>
              )
            }
          >
            <a href={desk}>{preview === 'Person' ? 'Rui Melo' : 'Working the black sand'}</a>
          </HoverCard>{' '}
          and the families who own the vines.
        </Text>
      );
      const walls = (
        <Text>
          The walls keep the wind off and give the heat back at night. There are enough of them on
          Pico to go around the equator twice, and every stone was carried by hand.
        </Text>
      );
      const harvest = (
        <Text>
          The grapes ripen low, on the rock itself. In a good September the harvest takes nine days,
          and the whole parish comes down to help.
        </Text>
      );
      // The text goes on the side where the card opens.
      return (
        <article data-part="story-text">
          <Heading level={3}>A vineyard on lava</Heading>
          {position === 'Bottom' && linked}
          {walls}
          {position === 'Right' && linked}
          {harvest}
          {position === 'Top' && linked}
        </article>
      );
    },
  ),
  banner: defineLab(
    [
      choice('Tone', ['Neutral', 'Accent', 'Info', 'Success', 'Warning', 'Danger']),
      choice('Appearance', ['Soft', 'Outline', 'Solid']),
      scale,
      choice('Align', ['Center', 'Start']),
      choice('Action', ['Link', 'Button', 'None']),
      choice('Dismiss button', ['Visible', 'Hidden']),
    ],
    ([tone, appearance, size, align, action, dismiss]) => {
      const notices = {
        Neutral: ['megaphone', 'Issue 12 is out.', 'Fourteen stories from three islands.'],
        Accent: ['calendar', 'Open day on May 9.', 'Come and see the proofs on the wall.'],
        Info: ['info', 'New section.', 'The style guide now covers place names.'],
        Success: ['circle-check', 'Sent to print.', 'The printer has all 96 pages.'],
        Warning: ['clock', 'Read only tonight.', 'The archive is back at 23:00.'],
        Danger: ['circle-alert', 'You are offline.', 'Your edits stay on this device.'],
      } as const;
      const [icon, heading, message] = notices[tone as keyof typeof notices];
      return (
        <div data-part="page-top">
          <Banner
            label="Notice"
            tone={unless('Neutral', tone)}
            appearance={unless('Soft', appearance)}
            size={sizes(size)}
            align={unless('Center', align)}
            icon={<Icon name={icon} />}
            heading={heading}
            action={
              action === 'Link' ? (
                <a href={desk}>Open the desk</a>
              ) : action === 'Button' ? (
                <Button size="sm" variant="secondary">
                  Open the desk
                </Button>
              ) : undefined
            }
            dismissible={dismiss === 'Visible'}
            dismissLabel="Dismiss the notice"
          >
            {message}
          </Banner>
          <Cluster align="between">
            <Brand href={desk} mark={<Icon name="layers" />}>
              Edition
            </Brand>
            <Button size="sm" variant="secondary">
              New story
            </Button>
          </Cluster>
        </div>
      );
    },
  ),
  'empty-state': defineLab(
    [
      choice('Kind', ['First use', 'No results', 'Error']),
      scale,
      choice('Surface', ['Plain', 'Dashed', 'Soft']),
      choice('Align', ['Center', 'Start']),
      choice('Icon', ['By kind', 'Image', 'Calendar']),
      choice('Tone', ['By kind', 'Info', 'Success', 'Warning', 'Danger']),
    ],
    ([kind, size, surface, align, sign, tone]) => {
      const states = {
        'First use': ['Start the winter edition', 'Write the first story or import drafts.'],
        'No results': ['No stories match “lighthose”', 'Check the spelling or clear the filters.'],
        Error: ['The proofs did not load', 'The archive is not answering. Your files are safe.'],
      } as const;
      const [title, description] = states[kind as keyof typeof states];
      return (
        <EmptyState
          kind={kind === 'No results' ? 'no-results' : kind === 'Error' ? 'error' : undefined}
          size={sizes(size)}
          surface={unless('Plain', surface)}
          align={unless('Center', align)}
          tone={unless('By kind', tone)}
          title={title}
          description={description}
          icon={
            sign === 'By kind' ? undefined : <Icon name={sign === 'Image' ? 'image' : 'calendar'} />
          }
          actions={
            <Button size={size === 'Small' ? 'sm' : undefined} variant="secondary">
              {kind === 'First use'
                ? 'New story'
                : kind === 'Error'
                  ? 'Try again'
                  : 'Clear filters'}
            </Button>
          }
        />
      );
    },
  ),
  compare: defineLab(
    [
      choice('Direction', ['Horizontal', 'Vertical']),
      choice('Starting position', ['25%', '50%', '75%'], '50%'),
      choice('Labels', ['Before and after', 'Named']),
    ],
    ([direction, position, labels]) => (
      <Compare
        label="Divider between the two versions"
        orientation={unless('Horizontal', direction)}
        defaultPosition={position === '50%' ? undefined : parseInt(position)}
        before={
          <img
            src="/examples/html/art/horizon.webp"
            alt="The sea at first light in black and white"
            width={1120}
            height={747}
            style={{ filter: 'grayscale(1)' }}
          />
        }
        after={
          <img
            src="/examples/html/art/horizon.webp"
            alt="The sea at first light in color"
            width={1120}
            height={747}
          />
        }
        beforeLabel={labels === 'Named' ? 'First proof' : undefined}
        afterLabel={labels === 'Named' ? 'Final print' : undefined}
      />
    ),
  ),
  kbd: defineLab(
    [
      choice('Shortcut', ['One key', 'Two keys', 'Three keys'], 'Two keys'),
      choice('Appearance', ['Raised', 'Soft', 'Ghost']),
      scale,
      choice('Place', ['Text', 'Button']),
    ],
    ([shortcut, look, size, place]) => {
      const appearance = unless<'soft' | 'ghost'>('Raised', look);
      const keys =
        shortcut === 'One key'
          ? 'escape'
          : shortcut === 'Two keys'
            ? ['command', 'K']
            : ['shift', 'command', 'P'];
      return place === 'Button' ? (
        <Button size={sizes(size)}>
          Search
          <Kbd size={sizes(size)} appearance={appearance} keys={keys} />
        </Button>
      ) : (
        <Text size={sizes(size)}>
          Press <Kbd size={sizes(size)} appearance={appearance} keys={keys} /> to search.
        </Text>
      );
    },
  ),
} satisfies Record<string, Lab>;
