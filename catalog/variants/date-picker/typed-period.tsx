import { DatePicker } from 'formafui/react';

export default function Example() {
  return (
    <DatePicker
      id="sales-from"
      typed
      typedLabel="Period"
      label="From"
      name="from"
      defaultValue="2027-06-03"
      end={{ id: 'sales-to', label: 'To', name: 'to', defaultValue: '2027-07-10' }}
      presets={[
        { label: 'Last 7 days', value: 'last-7' },
        { label: 'Last month', value: 'last-month' },
        { label: 'Year to date', value: 'year-to-date' },
      ]}
    />
  );
}
