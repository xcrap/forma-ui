import type { ReactNode } from 'react';
import {
  Badge,
  DescriptionItem,
  DescriptionList,
  Heatmap,
  Meter,
  Stat,
  StatGroup,
} from '@forma-ui/react';

// prettier-ignore
const orders = [
  4, 9, 7, 11, 5, 2, 1, 6, 8, 12, 10, 7, 3, 0, 5, 11, 9, 14, 8, 2, 2, 7, 10, 13, 16, 9, 4, 1,
  3, 8, 6, 12, 7, 0, 2, 9, 12, 15, 18, 11, 5, 3, 6, 10, 8, 13, 9, 3, 1, 4, 7, 11, 9, 6, 2, 0,
];

export const insightsThumbs = {
  stat: (
    <StatGroup label="Readers">
      <Stat
        label="Readers"
        value="48,210"
        change={{ value: '+12.4%', direction: 'up', tone: 'success', period: 'vs last week' }}
        trend={[31, 34, 33, 37, 36, 40, 38, 42, 41, 48]}
        layout="split"
      />
    </StatGroup>
  ),
  meter: (
    <Meter variant="ring" label="Pages sold" value={27} max={36} valueText="75%" help="27 of 36" />
  ),
  heatmap: (
    <Heatmap title="Print orders" start="2025-09-01" values={orders} measure="Orders" size="lg" />
  ),
  'description-list': (
    <DescriptionList dividers>
      <DescriptionItem term="Status">
        <Badge variant="success" dot>
          Approved
        </Badge>
      </DescriptionItem>
      <DescriptionItem term="Editor">Ana Freitas</DescriptionItem>
      <DescriptionItem term="Print run">12,000 copies</DescriptionItem>
    </DescriptionList>
  ),
} satisfies Record<string, ReactNode>;
