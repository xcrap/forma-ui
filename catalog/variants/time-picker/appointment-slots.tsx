import { TimePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <TimePicker
      id="appointment-slots-field"
      label="Recording slot"
      name="record_at"
      defaultValue="10:15"
      min="10:00"
      max="11:00"
      step={900}
      presets={[
        { label: '10:00', value: '10:00' },
        { label: '10:15', value: '10:15' },
        { label: '10:30', value: '10:30' },
        { label: '10:45', value: '10:45' },
        { label: '11:00', value: '11:00' },
      ]}
    />
  );
}
