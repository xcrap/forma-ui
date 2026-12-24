import { Chart } from '@forma-ui/react';

export default function Example() {
  return (
    <Chart
      title="Most read this week"
      orientation="horizontal"
      values="all"
      target={{ label: 'Weekly goal', value: 3000 }}
      labelHeading="Story"
      valueHeading="Readers"
      data={[
        { label: 'Working the black sand', value: 4120 },
        { label: 'Bread for the whole street', value: 3480 },
        { label: 'A walking map of Pico', value: 2210 },
        { label: 'Tide tables', value: 940 },
      ]}
    />
  );
}
