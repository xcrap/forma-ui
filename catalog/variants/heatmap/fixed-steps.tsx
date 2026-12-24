import type { CSSProperties } from 'react';
import { Card, Heatmap } from '@forma-ui/react';

// One number a day, from 1 November to 31 December.
// prettier-ignore
const orders = [
  18, 9, 7, 5, 11, 8, 5, 9, 15, 7, 12, 10, 9, 9, 0, 11, 4, 7, 9, 19, 5, 8, 8, 3, 9, 16,
  7, 0, 8, 6, 6, 9, 5, 5, 14, 8, 8, 4, 16, 7, 6, 6, 13, 6, 4, 7, 6, 9, 7, 7, 8, 4,
  5, 10, 1, 2, 2, 1, 0, 1, 1,
];

export default function Example() {
  return (
    <Card>
      <Heatmap
        title="Print orders"
        start="2025-11-01"
        values={orders}
        measure="Orders"
        levels={[1, 5, 10, 15]}
        legend={['None', '15 or more']}
        weekStartsOn="sunday"
        size="lg"
        style={{ '--fui-heatmap-color': 'var(--fui-chart-series-3)' } as CSSProperties}
      />
    </Card>
  );
}
