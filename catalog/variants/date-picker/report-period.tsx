import { DatePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatePicker
      id="period"
      layout="button"
      buttonLabel="Period"
      emptyLabel="All time"
      label="From"
      name="from"
      end={{ label: 'To', name: 'to' }}
      presets={[
        { label: 'Today', value: 'today' },
        { label: 'Last 7 days', value: 'last-7' },
        { label: 'Last 30 days', value: 'last-30' },
        { label: 'This month', value: 'this-month' },
        { label: 'Last month', value: 'last-month' },
      ]}
    />
  );
}
