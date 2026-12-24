import { DatetimePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatetimePicker
      id="release-slots-field"
      label="Publication slot"
      name="release"
      defaultValue="2027-04-12T09:00"
      min="2027-04-12T09:00"
      max="2027-04-12T18:00"
      step={1800}
      presets={[
        { label: 'Morning', value: '2027-04-12T09:00' },
        { label: 'Midday', value: '2027-04-12T12:30' },
        { label: 'Evening', value: '2027-04-12T18:00' },
      ]}
    />
  );
}
