import type { CSSProperties } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DescriptionItem,
  DescriptionList,
  Dial,
  Heatmap,
  Icon,
  LiveActivity,
  LiveActivityItem,
  Meter,
  Progress,
  RollingNumber,
  Stat,
  Timer,
  type LiveActivityItemProps,
  type StatChange,
} from 'formafui/react';
import { choice, defineLab, unless, type Lab } from './model';

const scale = choice('Size', ['Small', 'Medium', 'Large'], 'Medium');
const sizes = (value: string) => (value === 'Small' ? 'sm' : value === 'Large' ? 'lg' : undefined);

const changes: Record<string, StatChange> = {
  'Up and good': { value: '+12.4%', direction: 'up', tone: 'success' },
  'Up and bad': { value: '+12.4%', direction: 'up', tone: 'danger' },
  'Down and good': { value: '−8.1%', direction: 'down', tone: 'success' },
  'No change': { value: '0%', direction: 'flat' },
};
// prettier-ignore
const orders = [
  4, 9, 7, 11, 5, 2, 1, 6, 8, 12, 10, 7, 3, 0, 5, 11, 9, 14, 8, 2, 2, 7, 10, 13, 16, 9, 4, 1,
  3, 8, 6, 12, 7, 0, 2, 9, 12, 15, 18, 11, 5, 3, 6, 10, 8, 13, 9, 3, 1, 4, 7, 11, 9, 6, 2, 0,
];

const activities: Record<string, LiveActivityItemProps> = {
  'An upload': {
    leading: <Progress layout="ring" value={0.64} aria-label="Photos added" />,
    label: 'Adding 18 photos',
    value: '64%',
    note: '11 done, about 20 seconds left',
    actions: (
      <>
        <Button appearance="soft">Pause</Button>
        <Button appearance="soft">Cancel</Button>
      </>
    ),
  },
  'A call': {
    leading: <Avatar name="Inês Moura" tone="iris" />,
    label: 'Inês Moura',
    value: '4:12',
    note: 'Photographer, on the phone',
    actions: (
      <>
        <Button appearance="soft">Mute</Button>
        <Button appearance="soft" tone="danger">
          End call
        </Button>
      </>
    ),
  },
  'Something done': {
    tone: 'success',
    label: '18 photos added',
    note: 'They are at the end of the story',
    actions: (
      <>
        <Button appearance="soft">Undo</Button>
        <Button>Done</Button>
      </>
    ),
  },
  'A warning': {
    tone: 'warning',
    leading: <Icon name="triangle-alert" />,
    label: '3 photos are too large',
    note: 'The other 15 are in the story',
    actions: <Button>Choose others</Button>,
  },
};

/** The same three amounts, as what they can be. */
const kinds: Record<string, [Intl.NumberFormatOptions, readonly number[]]> = {
  Currency: [{ style: 'currency', currency: 'EUR' }, [986.5, 1023.7, 12480]],
  Percent: [{ style: 'percent' }, [0.64, 0.85, 1.2]],
  Weight: [{ style: 'unit', unit: 'kilogram' }, [5.4, 6.9, 18]],
  Compact: [{ notation: 'compact' }, [980, 1300, 2400000]],
};

export const insightsLabs = {
  stat: defineLab(
    [
      choice('Change', Object.keys(changes)),
      choice('Trend', ['Line', 'Bars', 'None']),
      choice('Target', ['None', '60,000']),
      choice('Layout', ['Stacked', 'Split']),
      choice('Appearance', ['Plain', 'Outline']),
      scale,
      choice('Works as', ['Text', 'Link', 'Selected link']),
    ],
    ([change, trend, target, layout, appearance, size, role]) => (
      <Stat
        label="Readers this week"
        href={role === 'Text' ? undefined : '/examples/html/'}
        selected={role === 'Selected link' ? true : undefined}
        value="48,210"
        change={{ ...changes[change], period: 'vs last week' }}
        trend={trend === 'None' ? undefined : [31, 34, 33, 37, 36, 40, 38, 42, 41, 48]}
        trendVariant={trend === 'Bars' ? 'bars' : undefined}
        trendLabel="Readers per week over ten weeks, from 31,000 to 48,000"
        target={
          target === 'None'
            ? undefined
            : { value: 48210, max: 60000, label: '80% of the goal of 60,000' }
        }
        layout={unless('Stacked', layout)}
        appearance={unless('Plain', appearance)}
        size={sizes(size)}
      />
    ),
  ),
  'rolling-number': defineLab(
    [
      choice('Value', ['Low', 'Middle', 'High']),
      choice('Written as', Object.keys(kinds)),
      choice('Size', ['As the text', 'Small', 'Medium', 'Large'], 'Large'),
      choice('Digits', ['As drawn', 'One width']),
      choice('Emphasis', ['All of it', 'Whole part'], 'Whole part'),
      choice('Direction', ['By the value', 'Up', 'Down']),
      choice('Motion', ['Roll', 'Fade']),
    ],
    ([which, kind, size, digits, emphasis, direction, motion]) => {
      const [format, values] = kinds[kind];
      return (
        <RollingNumber
          value={values[['Low', 'Middle', 'High'].indexOf(which)]}
          format={format}
          size={size === 'Medium' ? 'md' : sizes(size)}
          tabular={digits === 'One width'}
          emphasis={emphasis === 'Whole part' ? 'whole' : undefined}
          direction={direction === 'Up' ? 'up' : direction === 'Down' ? 'down' : undefined}
          motion={motion === 'Fade' ? 'fade' : undefined}
        />
      );
    },
  ),
  timer: defineLab(
    [
      choice('Time left', ['All of it', '6:40', '12 seconds'], '6:40'),
      choice('State', ['Waits', 'Runs']),
      choice('Shows', ['Time left', 'Time since the start']),
      choice('Face', ['Ticks', 'Dots', 'Line'], 'Ticks', ['Layout', 'In a line']),
      choice('Layout', ['Ring', 'In a line']),
      { ...scale, idle: ['Layout', 'In a line'] },
    ],
    ([left, state, shows, face, layout, size]) => (
      <Timer
        {...(layout === 'Ring'
          ? { label: 'Focus', face: unless('Ticks', face), size: sizes(size) }
          : { layout: 'inline', 'aria-label': 'Focus' })}
        duration={600}
        left={{ '6:40': 400, '12 seconds': 12 }[left]}
        count={shows === 'Time left' ? undefined : 'up'}
        running={state === 'Runs' || undefined}
      />
    ),
  ),
  'live-activity': defineLab(
    [
      choice('Going on', ['An upload', 'A call', 'Something done', 'A warning']),
      choice('Beside it', ['Nothing', 'A break']),
      choice('Panel', ['With actions', 'A note', 'None']),
    ],
    ([what, beside, panel]) => {
      const { note, actions, ...rest } = activities[what]!;
      return (
        <LiveActivity aria-label="Now">
          <LiveActivityItem
            id="activity"
            {...rest}
            note={panel === 'None' ? undefined : note}
            actions={panel === 'With actions' ? actions : undefined}
          />
          {beside === 'A break' && (
            <LiveActivityItem
              id="break"
              leading={<Icon name="clock" />}
              label="Break"
              value="3 min"
              note="Until 14:05"
            />
          )}
        </LiveActivity>
      );
    },
  ),
  meter: defineLab(
    [
      choice('Shape', ['Bar', 'Parts', 'Ring', 'Upright']),
      choice('Amount', ['Comfortable', 'High', 'Too high']),
      choice('Tone', ['By threshold', 'Success', 'Info'], 'By threshold', ['Shape', 'Parts']),
      choice('Target', ['None', '80%'], 'None', ['Shape', 'Parts', 'Ring', 'Upright']),
      scale,
    ],
    ([shape, amount, tone, target, size]) => {
      const used = { Comfortable: 52, High: 78, 'Too high': 94 }[amount]!;
      const left = 100 - used + ' GB left on this plan.';
      if (shape === 'Parts')
        return (
          <Meter
            id="archive"
            label="Photo archive"
            help={left}
            parts={[
              { label: 'Photographs', value: used - 22, text: used - 22 + ' GB' },
              { label: 'Proofs', value: 14, text: '14 GB' },
              { label: 'Recordings', value: 8, text: '8 GB' },
            ]}
            size={sizes(size)}
          />
        );
      return (
        <Meter
          id="archive"
          label="Photo archive"
          value={used}
          low={70}
          high={90}
          optimum={0}
          help={left}
          variant={shape === 'Ring' ? 'ring' : shape === 'Upright' ? 'upright' : undefined}
          tone={unless('By threshold', tone)}
          target={target === 'None' ? undefined : 80}
          size={sizes(size)}
        />
      );
    },
  ),
  dial: defineLab(
    [
      choice('Value', ['Comfortable', 'High', 'Too high'], 'High'),
      choice('Thresholds', ['None', '70 and 90']),
      choice('Sweep', ['Three-quarters', 'Full', 'Half']),
      choice('Face', ['Ticks', 'Fine', 'Line']),
      choice('Scale', ['None', '4 parts', '5 parts'], '4 parts', ['Size', 'Small']),
      choice('Tone', ['Neutral', 'Success', 'Info']),
      choice('Size', ['Small', 'Medium', 'Large'], 'Large'),
    ],
    ([amount, thresholds, sweep, face, scale, tone, size]) => (
      <Dial
        id="server"
        label="Server load"
        value={{ Comfortable: 42, High: 78, 'Too high': 94 }[amount]!}
        unit="%"
        {...(thresholds !== 'None' && { low: 70, high: 90, optimum: 0 })}
        sweep={unless('Three-quarters', sweep)}
        face={unless('Ticks', face)}
        scale={scale === 'None' || size === 'Small' ? undefined : parseInt(scale)}
        tone={unless('Neutral', tone)}
        size={sizes(size)}
      />
    ),
  ),
  heatmap: defineLab(
    [
      choice('Size', ['Small', 'Medium', 'Large'], 'Large'),
      choice('Week starts on', ['Monday', 'Sunday']),
      choice('Steps', ['Quarters', 'Fixed']),
      choice('Color', ['Series 1', 'Series 2', 'Neutral']),
    ],
    ([size, first, steps, color]) => {
      const ink = { 'Series 2': 'var(--fui-chart-series-2)', Neutral: 'var(--fui-muted)' }[color];
      return (
        <Card>
          <Heatmap
            id="print-orders"
            title="Print orders"
            start="2025-09-01"
            values={orders}
            measure="Orders"
            weekStartsOn={unless('Monday', first)}
            levels={steps === 'Fixed' ? [1, 3, 6, 9] : undefined}
            size={sizes(size)}
            style={ink ? ({ '--fui-heatmap-color': ink } as CSSProperties) : undefined}
          />
        </Card>
      );
    },
  ),
  'description-list': defineLab(
    [
      choice('Layout', ['Inline', 'Stacked', 'Grid']),
      choice('Values', ['At the start', 'At the end']),
      choice('Dividers', ['Visible', 'Hidden']),
      choice('Row action', ['Hidden', 'Visible']),
      scale,
    ],
    ([layout, align, dividers, action, size]) => (
      <DescriptionList
        layout={unless('Inline', layout)}
        align={align === 'At the end' ? 'end' : undefined}
        dividers={dividers === 'Visible'}
        size={sizes(size)}
      >
        <DescriptionItem term="Story">Working the black sand</DescriptionItem>
        <DescriptionItem term="Status">
          <Badge variant="success" dot>
            Approved
          </Badge>
        </DescriptionItem>
        <DescriptionItem
          term="Release"
          action={
            action === 'Visible' ? (
              <Button size="sm" variant="ghost" aria-label="Change release">
                Change
              </Button>
            ) : undefined
          }
        >
          Friday, December 12, 07:00
        </DescriptionItem>
        <DescriptionItem term="Print run">12,000 copies</DescriptionItem>
      </DescriptionList>
    ),
  ),
} satisfies Record<string, Lab>;
