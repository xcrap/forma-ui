import { Chart } from '@forma-ui/react';

const visits = [
  { label: 'Mon', value: 640 },
  { label: 'Tue', value: 820 },
  { label: 'Wed', value: 730 },
  { label: 'Thu', value: 940 },
  { label: 'Fri', value: 1120 },
  { label: 'Sat', value: 880 },
  { label: 'Sun', value: 1060 },
];

export default function Example() {
  return (
    <Chart
      title="Weekly readership"
      variant="line"
      data={visits}
      labelHeading="Day"
      valueHeading="Readers"
    />
  );
}
