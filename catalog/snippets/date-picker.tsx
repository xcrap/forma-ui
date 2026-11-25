import { DatePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatePicker
      name="starts"
      label="Start date"
      defaultValue="2026-11-25"
      end={{ name: 'ends', label: 'End date', defaultValue: '2026-11-28' }}
    />
  );
}
