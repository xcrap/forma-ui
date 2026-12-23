import { Segmented } from '@forma-ui/react';

export default function Example() {
  return (
    <Segmented
      legend="Edition format"
      name="edition-format"
      defaultValue="print"
      options={[
        { value: 'print', label: 'Print' },
        { value: 'web', label: 'Web' },
        { value: 'audio', label: 'Audio', disabled: true },
      ]}
    />
  );
}
