import { Chart } from '@forma-ui/react';

export default function Example() {
  return (
    <Chart
      title="Weekly change in subscriptions"
      variant="bar"
      labelHeading="Edition"
      valueHeading="Net change"
      data={[
        { label: 'Print', value: 28 },
        { label: 'Audio', value: -12 },
        { label: 'Digital', value: 64 },
        { label: 'Archive', value: 18 },
      ]}
    />
  );
}
