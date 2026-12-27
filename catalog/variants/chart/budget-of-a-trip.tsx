import { useState } from 'react';
import { Chart, Segmented } from 'formafui/react';

const categories = ['Travel', 'Hotel', 'Food', 'Museums', 'Left over'];
const amounts = {
  planned: [420, 560, 300, 120, 100],
  spent: [396, 560, 84, 36, 424],
};

export default function Example() {
  const [shown, setShown] = useState<keyof typeof amounts>('planned');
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
      data={categories.map((label, index) => ({
        label,
        value: amounts[shown][index],
        // What is left is not one of the categories, so it is gray.
        color: label === 'Left over' ? 'var(--fui-control-edge)' : undefined,
      }))}
    />
  );
}
