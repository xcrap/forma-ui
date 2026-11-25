import { DatetimePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatetimePicker
      name="visible_from"
      label="Visible from"
      defaultValue="2027-03-19T09:00"
      step="900"
      end={{ name: 'visible_until', label: 'Visible until', defaultValue: '2027-03-22T18:00' }}
    />
  );
}
