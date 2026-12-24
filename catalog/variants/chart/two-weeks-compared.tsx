import { Chart } from '@forma-ui/react';

export default function Example() {
  return (
    <Chart
      title="Readers by day"
      variant="line"
      labelHeading="Day"
      series={[{ name: 'This week' }, { name: 'Last week', previous: true }]}
      data={[
        { label: 'Mon', values: [640, 590] },
        { label: 'Tue', values: [820, 700] },
        { label: 'Wed', values: [730, 760] },
        { label: 'Thu', values: [940, 810], note: 'Print day' },
        { label: 'Fri', values: [1120, 980] },
        { label: 'Sat', values: [880, 850] },
        { label: 'Sun', values: [1060, 900] },
      ]}
    />
  );
}
