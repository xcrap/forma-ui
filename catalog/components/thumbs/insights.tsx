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

/** Twenty-two weeks of orders: quiet weekends, and a rush every fourth week when an issue closes. */
const orders = Array.from({ length: 154 }, (_, day) => {
  const weekend = day % 7 > 4;
  const rush = Math.floor(day / 7) % 4 === 2 ? 8 : 0;
  const noise = (day * 37 + ((day * day) % 11)) % 9;
  return weekend ? noise % 4 : noise + rush;
});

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
    <Heatmap title="Print orders" start="2026-06-29" values={orders} measure="Orders" size="lg" />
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
