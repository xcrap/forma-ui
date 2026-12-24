import { Calendar } from '@forma-ui/react';

const taken = [
  { date: '2027-05-10', until: '2027-05-12', note: 'Taken', disabled: true },
  { date: '2027-05-28', until: '2027-06-02', note: 'Taken', disabled: true },
];

export default function Example() {
  return (
    <Calendar
      id="arrive"
      label="Arrive"
      name="arrive"
      defaultValue="2027-05-14"
      min="2027-05-01"
      end={{ label: 'Leave', name: 'leave', defaultValue: '2027-05-19' }}
      months={2}
      nights
      days={taken}
    />
  );
}
