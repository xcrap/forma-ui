import { DatePicker } from '@forma-ui/react';

const taken = [
  { date: '2027-06-24', until: '2027-06-27', note: 'Taken', disabled: true },
  { date: '2027-07-21', until: '2027-07-25', note: 'Taken', disabled: true },
];

export default function Example() {
  return (
    <DatePicker
      id="guesthouse-stay-field"
      label="Check in"
      name="check-in"
      defaultValue="2027-07-05"
      min="2027-06-01"
      end={{ label: 'Check out', name: 'check-out', defaultValue: '2027-07-09' }}
      months={2}
      nights
      minDays={2}
      maxDays={14}
      days={taken}
    />
  );
}
