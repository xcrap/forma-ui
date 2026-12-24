import { Calendar } from '@forma-ui/react';

const crossings = [
  { date: '2027-06-07', until: '2027-06-10', short: '€34', note: 'Horta to Velas' },
  { date: '2027-06-11', until: '2027-06-13', short: '€48', note: 'Horta to Velas, weekend' },
  { date: '2027-06-14', until: '2027-06-17', short: '€34', note: 'Horta to Velas' },
  { date: '2027-06-18', until: '2027-06-20', short: '€48', note: 'Horta to Velas, weekend' },
];

export default function Example() {
  return (
    <Calendar
      id="crossing"
      label="Crossing"
      name="crossing"
      defaultValue="2027-06-10"
      min="2027-06-07"
      max="2027-06-20"
      appearance="framed"
      days={crossings}
    />
  );
}
