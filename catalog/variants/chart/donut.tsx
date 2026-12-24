import { Chart } from '@forma-ui/react';

export default function Example() {
  return (
    <Chart
      title="Where an issue goes"
      description="The winter edition, first month"
      variant="donut"
      totalLabel="Copies"
      focusable
      labelHeading="Sold through"
      valueHeading="Copies"
      data={[
        { label: 'Subscribers', value: 5400 },
        { label: 'Kiosks', value: 3100 },
        { label: 'Bookshops', value: 2150 },
        { label: 'Our own shop', value: 1200 },
        { label: 'Everything else', value: 550, color: 'var(--fui-control-strong)' },
      ]}
    />
  );
}
