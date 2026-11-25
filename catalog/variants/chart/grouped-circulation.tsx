import { Chart } from '@forma-ui/react';
export default function Example() {
  return (
    <Chart
      title="Quarterly circulation"
      variant="bar"
      series={['Print', 'Digital']}
      labelHeading="Quarter"
      data={[
        { label: 'Q1', values: [820, 1100] },
        { label: 'Q2', values: [910, 1420] },
        { label: 'Q3', values: [750, 1630] },
        { label: 'Q4', values: [1020, 1890] },
      ]}
    />
  );
}
