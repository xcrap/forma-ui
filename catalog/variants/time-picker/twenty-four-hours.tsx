import { TimePicker } from 'formafui/react';

export default function Example() {
  return (
    <TimePicker
      id="kiln-on"
      name="kiln_on"
      label="Kiln on"
      format="iso"
      defaultValue="13:30"
      end={{ id: 'kiln-off', name: 'kiln_off', label: 'Kiln off', defaultValue: '21:45' }}
    />
  );
}
