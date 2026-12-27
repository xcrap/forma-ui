import { useState } from 'react';
import { Chart, Segmented } from 'formafui/react';

const budget = [
  { label: 'Travel', planned: 420, spent: 396 },
  { label: 'Hotel', planned: 560, spent: 560 },
  { label: 'Food', planned: 300, spent: 84 },
  { label: 'Museums', planned: 120, spent: 36 },
  // This is not one of the categories, so it is gray.
  { label: 'Left over', planned: 100, spent: 424, color: 'var(--fui-control-edge)' },
];

export default function Example() {
  const [shown, setShown] = useState<'planned' | 'spent'>('planned');
  return (
    <Chart
      title="Trip to Porto"
      description="Two people, in May"
      actions={
        <Segmented
          size="sm"
          legend="Amounts"
          hideLegend
          value={shown}
          onValueChange={setShown}
          options={[
            { value: 'planned', label: 'Planned' },
            { value: 'spent', label: 'Spent' },
          ]}
        />
      }
      variant="donut"
      thickness="thin"
      totalLabel="for four days"
      focusable
      format={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
      labelHeading="Category"
      valueHeading="Amount"
      data={budget.map(({ label, color, ...amounts }) => ({ label, color, value: amounts[shown] }))}
    />
  );
}
