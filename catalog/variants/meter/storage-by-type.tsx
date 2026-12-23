import { Meter } from '@forma-ui/react';

export default function Example() {
  return (
    <Meter
      size="lg"
      label="Desk storage"
      max={100}
      valueText="68.4 of 100 GB"
      parts={[
        { label: 'Photographs', value: 38.2, text: '38.2 GB' },
        { label: 'Page proofs', value: 16.5, text: '16.5 GB' },
        { label: 'Recordings', value: 9.4, text: '9.4 GB' },
        { label: 'Maps', value: 3.1, text: '3.1 GB' },
        { label: 'Other', value: 1.2, text: '1.2 GB' },
      ]}
    />
  );
}
