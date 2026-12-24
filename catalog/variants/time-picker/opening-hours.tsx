import { TimePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <TimePicker
      name="opening"
      label="Opens at"
      defaultValue="09:00"
      step="900"
      overnight
      end={{ name: 'closing', label: 'Closes at', defaultValue: '17:30' }}
    />
  );
}
