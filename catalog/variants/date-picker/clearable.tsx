import { DatePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <DatePicker
      id="clearable-field"
      label="Embargo lifts"
      name="embargo"
      defaultValue="2027-03-10"
      presets={[
        { label: 'Release day', value: '2027-03-02' },
        { label: 'No embargo', value: '' },
      ]}
    />
  );
}
