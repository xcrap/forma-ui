import { Calendar } from '@forma-ui/react';

export default function Example() {
  return (
    <Calendar
      id="limited-edition-calendar"
      label="Print reservation"
      name="print_date"
      defaultValue="2027-05-12"
      min="2027-05-10"
      max="2027-05-14"
      presets={[
        { label: 'First press', value: '2027-05-10' },
        { label: 'Final press', value: '2027-05-14' },
      ]}
    />
  );
}
