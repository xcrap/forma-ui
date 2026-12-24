import { DatetimePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatetimePicker
      id="overnight-window-field"
      label="Shift begins"
      name="starts"
      defaultValue="2027-04-11T22:00"
      step={900}
      end={{ label: 'Shift ends', name: 'ends', defaultValue: '2027-04-12T06:00' }}
      presets={[
        { label: 'Night desk', value: '2027-04-11T22:00', end: '2027-04-12T06:00' },
        { label: 'Day desk', value: '2027-04-12T06:00', end: '2027-04-12T14:00' },
      ]}
    />
  );
}
