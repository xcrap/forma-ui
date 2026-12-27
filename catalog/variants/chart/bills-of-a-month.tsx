import { useState } from 'react';
import { Button, Chart, Icon, RollingText } from 'formafui/react';

const names = ['Electricity', 'Internet', 'Phone', 'Heating', 'Water'];
const months = [
  {
    name: 'December',
    amounts: [70, 38, 31, 96, 44],
    days: ['Tue 8', 'Fri 11', 'Tue 15', 'Mon 21', 'Mon 28'],
  },
  {
    name: 'January',
    amounts: [64, 38, 24, 72, 50],
    days: ['Fri 8', 'Tue 12', 'Fri 15', 'Wed 20', 'Thu 28'],
  },
  {
    name: 'February',
    amounts: [92, 38, 58, 104, 27],
    days: ['Mon 8', 'Fri 12', 'Mon 15', 'Fri 19', 'Thu 25'],
  },
];

export default function Example() {
  const [month, setMonth] = useState(1);
  const { name, amounts, days } = months[month]!;
  // Only marked at the end, because a button that is really disabled loses the focus.
  const step = (way: -1 | 1) => ({
    variant: 'ghost' as const,
    size: 'sm' as const,
    iconOnly: true,
    'aria-label': way < 0 ? 'Previous month' : 'Next month',
    'aria-disabled': !months[month + way],
    onClick: () => setMonth(months[month + way] ? month + way : month),
  });
  return (
    <Chart
      title={
        <>
          Bills in <RollingText role="status">{name}</RollingText>
        </>
      }
      actions={
        <>
          <Button {...step(-1)}>
            <Icon name="chevron-left" />
          </Button>
          <Button {...step(1)} inset="end">
            <Icon name="chevron-right" />
          </Button>
        </>
      }
      variant="donut"
      thickness="thin"
      ink
      size="lg"
      totalLabel="due this month"
      table="focus"
      focusable
      format={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }}
      labelHeading="Bill"
      valueHeading="Amount"
      data={names.map((label, index) => ({ label, value: amounts[index]!, note: days[index] }))}
    />
  );
}
