import { Chart } from '@forma-ui/react';

export default function Example() {
  return (
    <Chart
      title="Copies by edition"
      description="Press a name to leave it out"
      stacked
      legend="filter"
      labelHeading="Issue"
      series={['Print', 'Digital', 'Large type']}
      data={[
        { label: 'Spring', values: [8200, 2100, 300] },
        { label: 'Summer', values: [9100, 3400, 350] },
        { label: 'Autumn', values: [7600, 3900, 320] },
        { label: 'Winter', values: [8800, 4300, 400] },
      ]}
    />
  );
}
