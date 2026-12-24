import { DatePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatePicker
      id="range-presets-field"
      label="Activity from"
      name="from"
      defaultValue="2027-04-01"
      end={{ label: 'Through', name: 'through', defaultValue: '2027-04-30' }}
      presets={[
        { label: 'April', value: '2027-04-01', end: '2027-04-30' },
        { label: 'May', value: '2027-05-01', end: '2027-05-31' },
        { label: 'Quarter', value: '2027-04-01', end: '2027-06-30' },
      ]}
    />
  );
}
