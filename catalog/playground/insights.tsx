import type { CSSProperties } from 'react';
import {
  Badge,
  Button,
  Card,
  DescriptionItem,
  DescriptionList,
  Heatmap,
  Meter,
  Stat,
  type StatChange,
} from '@forma-ui/react';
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

export const insightsLabs = {
  stat: defineLab(
    [
      choice('Change', Object.keys(changes)),
      choice('Trend', ['Line', 'Bars', 'None']),
      choice('Layout', ['Stacked', 'Split']),
      scale,
    ],
    ([change, trend, layout, size]) => (
      <Card>
        <Stat
          label="Readers this week"
          value="48,210"
          change={{ ...changes[change], period: 'vs last week' }}
          trend={trend === 'None' ? undefined : [31, 34, 33, 37, 36, 40, 38, 42, 41, 48]}
          trendVariant={trend === 'Bars' ? 'bars' : undefined}
          trendLabel="Readers per week over ten weeks, from 31,000 to 48,000"
          layout={unless('Stacked', layout)}
          size={sizes(size)}
        />
      </Card>
    ),
  ),
  meter: defineLab(
    [
      choice('Shape', ['Bar', 'Parts', 'Ring']),
      choice('Amount', ['Comfortable', 'High', 'Too high']),
      choice('Tone', ['By threshold', 'Success', 'Info']),
      scale,
    ],
    ([shape, amount, tone, size]) => {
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
          variant={shape === 'Ring' ? 'ring' : undefined}
          tone={unless('By threshold', tone)}
          size={sizes(size)}
        />
      );
    },
  ),
  heatmap: defineLab(
    [
      choice('Size', ['Small', 'Medium', 'Large'], 'Large'),
      choice('Week starts on', ['Monday', 'Sunday']),
      choice('Steps', ['Quarters', 'Fixed']),
      choice('Color', ['Blue', 'Violet', 'Neutral']),
    ],
    ([size, first, steps, color]) => {
      const ink = { Violet: 'var(--ui-chart-series-4)', Neutral: 'var(--ui-muted)' }[color];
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
            style={ink ? ({ '--ui-heatmap-color': ink } as CSSProperties) : undefined}
          />
        </Card>
      );
    },
  ),
  'description-list': defineLab(
    [
      choice('Layout', ['Inline', 'Stacked', 'Grid']),
      choice('Dividers', ['Visible', 'Hidden']),
      choice('Row action', ['Hidden', 'Visible']),
    ],
    ([layout, dividers, action]) => (
      <DescriptionList layout={unless('Inline', layout)} dividers={dividers === 'Visible'}>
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
          Friday 12 December, 07:00
        </DescriptionItem>
        <DescriptionItem term="Print run">12,000 copies</DescriptionItem>
      </DescriptionList>
    ),
  ),
} satisfies Record<string, Lab>;
