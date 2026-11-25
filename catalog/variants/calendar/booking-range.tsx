import { Calendar } from '@forma-ui/react';

export default function Example() {
  return (
    <Calendar
      name="arrival"
      label="Arrival"
      defaultValue="2027-03-11"
      min="2027-03-01"
      max="2027-03-31"
      end={{ name: 'departure', label: 'Departure', defaultValue: '2027-03-14' }}
    />
  );
}
