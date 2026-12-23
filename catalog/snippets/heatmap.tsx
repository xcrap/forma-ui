import { Card, Heatmap } from '@forma-ui/react';

// One number a day, from 1 October to 31 December.
// prettier-ignore
const filed = [
  7, 11, 7, 0, 0, 3, 9, 0, 15, 7, 2, 1, 4, 0, 8, 5, 6, 0, 0, 6, 8, 4, 5, 8, 3, 0,
  3, 3, 8, 10, 7, 1, 2, 2, 0, 4, 5, 9, 0, 0, 3, 4, 5, 6, 2, 1, 0, 2, 4, 7, 6, 2,
  3, 0, 3, 10, 2, 4, 3, 0, 1, 4, 4, 5, 0, 2, 2, 2, 2, 4, 4, 8, 3, 0, 2, 2, 2, 3,
  9, 4, 1, 0, 2, 3, 2, 1, 0, 0, 0, 0, 0, 0,
];

export default function Example() {
  return (
    <Card>
      <Heatmap
        title="Stories filed this quarter"
        start="2025-10-01"
        values={filed}
        measure="Stories filed"
        summary="312 stories, 15 on the busiest day"
        size="lg"
      />
    </Card>
  );
}
