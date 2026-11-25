import { Chart } from '@forma-ui/react';
export default function Example() {
  return (
    <Chart
      title="Archive readership"
      variant="area"
      valueHeading="Readers"
      labelHeading="Month"
      data={[
        { label: 'Jan', value: 320 },
        { label: 'Feb', value: 450 },
        { label: 'Mar', value: 400 },
        { label: 'Apr', value: 610 },
        { label: 'May', value: 750 },
        { label: 'Jun', value: 880 },
      ]}
    />
  );
}
