import { TimePicker } from '@forma-ui/react';

export default function Example() {
  return (
    <TimePicker
      id="second-precision-field"
      label="Start cue"
      name="start_cue"
      step={1}
      defaultValue="00:00:15"
      end={{ label: 'End cue', name: 'end_cue', defaultValue: '00:01:30' }}
    />
  );
}
